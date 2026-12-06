import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { STARTER_RECIPES } from '../../shared/sticker/index.js';
import { createApp } from '../app.js';
import { CoinGeckoClient } from '../services/coingecko.js';
import { ImageProxyService } from '../services/image-proxy.js';
import { MemoryShareStore, computeShareId } from '../services/share-store.js';

function createMockCoinGeckoFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/nfts/pudgy-penguins')) {
      return new Response(
        JSON.stringify({
          id: 'pudgy-penguins',
          name: 'Pudgy Penguins',
          symbol: 'PPG',
          asset_platform_id: 'ethereum',
          image: { small_2x: null, small: null },
          banner_image: null,
          native_currency_symbol: 'ETH',
          floor_price: { native_currency: 2.1, usd: 6200 },
          floor_price_24h_percentage_change: { usd: 8.4 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'content-type': 'application/json' },
    });
  });
}

describe('Short Share Links, OG Preview Cards & TTL Cleanup (/api/v1/shares & /m/:id)', () => {
  it('deduplicates identical specs, renders a 1200x630 OG card PNG, and serves crawler OG HTML on /m/:id', async () => {
    const cgFetch = createMockCoinGeckoFetch();
    const shareStore = new MemoryShareStore({ ttlDays: 14, maxShares: 50 });
    const app = createApp({
      coingecko: new CoinGeckoClient({ fetchImpl: cgFetch as unknown as typeof fetch }),
      imageProxy: new ImageProxyService({ fetchImpl: cgFetch as unknown as typeof fetch }),
      shareStore,
    });

    const spec = STARTER_RECIPES[0]!.spec;
    const expectedId = computeShareId(spec);

    const createRes1 = await app.request('https://slapface.vercel.app/api/v1/shares', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ spec }),
    });
    expect(createRes1.status).toBe(201);
    const created1 = await createRes1.json();
    expect(created1.id).toBe(expectedId);
    expect(created1.url).toBe(`https://slapface.vercel.app/m/${expectedId}`);
    expect(created1.ttlDays).toBe(14);

    // Identical spec deduplicates to the exact same short ID
    const createRes2 = await app.request('https://slapface.vercel.app/api/v1/shares', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ spec }),
    });
    expect(createRes2.status).toBe(201);
    const created2 = await createRes2.json();
    expect(created2.id).toBe(created1.id);

    // Fetch stored spec
    const getRes = await app.request(`https://slapface.vercel.app/api/v1/shares/${created1.id}`);
    expect(getRes.status).toBe(200);
    const fetched = await getRes.json();
    expect(fetched.spec.title).toBe(spec.title);

    // Landing page serves OpenGraph & Twitter large card tags + client redirect
    const landingRes = await app.request(`https://slapface.vercel.app/m/${created1.id}`);
    expect(landingRes.status).toBe(200);
    const html = await landingRes.text();
    expect(html).toContain('property="og:image"');
    expect(html).toContain(`/api/v1/shares/${created1.id}/og.png`);
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain(`window.location.replace("/?m=${created1.id}")`);

    // On-demand 1200x630 OpenGraph PNG
    const ogRes = await app.request(
      `https://slapface.vercel.app/api/v1/shares/${created1.id}/og.png`,
    );
    expect(ogRes.status).toBe(200);
    expect(ogRes.headers.get('content-type')).toBe('image/png');
    const meta = await sharp(Buffer.from(await ogRes.arrayBuffer())).metadata();
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });

  it('automatically cleans up expired shares and enforces maxShares overflow cap', async () => {
    let fakeNow = 1_750_000_000_000;
    const shareStore = new MemoryShareStore({
      ttlDays: 7,
      maxShares: 10,
      nowFn: () => fakeNow,
    });

    const specA = { ...STARTER_RECIPES[0]!.spec, title: 'Meme A' };
    const specB = { ...STARTER_RECIPES[0]!.spec, title: 'Meme B' };
    const specC = { ...STARTER_RECIPES[0]!.spec, title: 'Meme C' };

    const recA = await shareStore.save(specA);
    fakeNow += 4 * 86_400_000; // +4 days
    const recB = await shareStore.save(specB);
    fakeNow += 4 * 86_400_000; // +8 days total (recA expired, recB still valid)
    const recC = await shareStore.save(specC);

    // Lazy read expiry deletes recA
    expect(await shareStore.get(recA.id)).toBeNull();
    expect(await shareStore.get(recB.id)).not.toBeNull();

    // Cleanup enforces cap (evicts oldest overflow recB when maxShares=1)
    const summary = await shareStore.cleanup({ maxShares: 1 });
    expect(summary.deletedOverflow).toBe(1);
    expect(summary.remaining).toBe(1);
    expect(await shareStore.get(recB.id)).toBeNull();
    expect(await shareStore.get(recC.id)).not.toBeNull();
  });

  it('protects GET /api/v1/shares/cleanup when CRON_SECRET is set and supports zero-storage /nft/:id OG landing', async () => {
    const prevSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = 'test-cron-secret';
    try {
      const cgFetch = createMockCoinGeckoFetch();
      const app = createApp({
        coingecko: new CoinGeckoClient({ fetchImpl: cgFetch as unknown as typeof fetch }),
        imageProxy: new ImageProxyService({ fetchImpl: cgFetch as unknown as typeof fetch }),
        shareStore: new MemoryShareStore(),
      });

      const unauth = await app.request('https://slapface.vercel.app/api/v1/shares/cleanup');
      expect(unauth.status).toBe(401);

      const auth = await app.request('https://slapface.vercel.app/api/v1/shares/cleanup', {
        headers: { authorization: 'Bearer test-cron-secret' },
      });
      expect(auth.status).toBe(200);
      const body = await auth.json();
      expect(body.ok).toBe(true);

      const nftLanding = await app.request('https://slapface.vercel.app/nft/pudgy-penguins');
      expect(nftLanding.status).toBe(200);
      const html = await nftLanding.text();
      expect(html).toContain('/api/v1/og/nft/pudgy-penguins.png');
      expect(html).toContain('/?nft=pudgy-penguins');
    } finally {
      if (prevSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevSecret;
    }
  });
});
