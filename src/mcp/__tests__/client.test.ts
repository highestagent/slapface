import { describe, expect, it } from 'vitest';
import {
  SlapFaceApiError,
  SlapFaceClient,
  SlapFaceLinks,
  buildUrl,
  memecoinSlug,
  normalizeBaseUrl,
} from '../api/index.js';
import {
  PNG_SIGNATURE,
  SOLANA_CA,
  TEST_BASE_URL,
  TINY_PNG_DATA_URI,
  createTestApi,
  startsWith,
} from './fixtures.js';

describe('HTTP core helpers', () => {
  it('normalizes base URLs and rejects non-http origins', () => {
    expect(normalizeBaseUrl('https://slapface.vercel.app///')).toBe('https://slapface.vercel.app');
    expect(() => normalizeBaseUrl('slapface.vercel.app')).toThrow(/http/);
  });

  it('builds URLs and drops empty query values', () => {
    expect(
      buildUrl('https://x.test/', '/api/v1/search', { q: 'pepe', page: undefined, a: '' }),
    ).toBe('https://x.test/api/v1/search?q=pepe');
  });
});

describe('SlapFaceLinks', () => {
  const links = new SlapFaceLinks('https://slapface.vercel.app/');

  it('builds live render URLs for every format', () => {
    const urls = links.raidFormats('$pepe', { size: 320 });
    expect(Object.keys(urls)).toEqual(['png', 'gif', 'webp', 'awebp', 'svg']);
    expect(urls.gif).toBe(
      'https://slapface.vercel.app/api/v1/stickers/raid/%24pepe?format=gif&size=320',
    );
    expect(links.flip('pepe', 'wif', 'png')).toBe(
      'https://slapface.vercel.app/api/v1/stickers/flip?a=pepe&b=wif&format=png',
    );
    expect(links.mcap('bonk', 'png', { target: 5e9 })).toContain('target=5000000000');
    expect(links.raidPackZip('wif')).toContain('download=zip&format=webp');
    expect(links.quick({ coin: 'bitcoin', finish: 'holo' }, 'webp')).toBe(
      'https://slapface.vercel.app/api/v1/stickers/quick?coin=bitcoin&finish=holo&format=webp',
    );
  });

  it('builds landing pages and canonical memecoin slugs', () => {
    expect(links.flipPage('pepe', 'dogwifcoin')).toBe(
      'https://slapface.vercel.app/flip/pepe/dogwifcoin',
    );
    expect(links.vsPage('pudgy-penguins', 'bored-ape-yacht-club')).toBe(
      'https://slapface.vercel.app/vs/pudgy-penguins/bored-ape-yacht-club',
    );
    expect(links.absolute('/api/v1/stickers/raid/pepe?format=png')).toBe(
      'https://slapface.vercel.app/api/v1/stickers/raid/pepe?format=png',
    );
    expect(
      memecoinSlug({
        kind: 'onchain',
        network: 'solana',
        address: SOLANA_CA,
        name: 'dogwifhat',
        symbol: 'WIF',
        imageUrl: null,
        priceUsd: 2.1,
        priceChange24h: 24.5,
        volume24hUsd: null,
        marketCapUsd: null,
      }),
    ).toBe(`solana:${SOLANA_CA}`);
  });
});

describe('SlapFaceClient against the in-process API', () => {
  it('searches, reads trending, and lists memecoin markets', async () => {
    const { client } = createTestApi();

    const search = await client.search('pudgy');
    expect(search.query).toBe('pudgy');
    expect(search.nfts[0]?.id).toBe('pudgy-penguins');

    const trending = await client.trending();
    expect(trending.coins[0]?.id).toBe('pepe');

    const markets = await client.memecoinMarkets({ perPage: 5 });
    expect(markets.category).toBe('meme-token');
    expect(markets.coins.map((c) => c.id)).toEqual(['pepe', 'dogwifcoin']);
  });

  it('resolves tickers and raw contract addresses', async () => {
    const { client } = createTestApi();

    const pepe = await client.resolveMemecoin('$PEPE');
    expect(pepe.token.kind).toBe('coin');
    expect(memecoinSlug(pepe.token)).toBe('pepe');

    const ca = await client.resolveMemecoin(SOLANA_CA);
    expect(ca.token.kind).toBe('onchain');
    expect(ca.milestone.targetLabel).toBe('$100M');
    expect(memecoinSlug(ca.token)).toBe(`solana:${SOLANA_CA}`);
  });

  it('generates memecoin stickers, battles, milestones and raid packs', async () => {
    const { client } = createTestApi();

    const raid = await client.raidSticker('pepe');
    expect(raid.mood.tier).toBe('mega-pump');
    expect(raid.spec.sources[0]?.sourceId).toBe('coin:pepe');

    const flip = await client.flipBattle('pepe', 'wif');
    expect(flip.winner).toBe('left');
    expect(flip.rightToken.kind).toBe('coin');

    const mcap = await client.mcapMilestone('pepe', 10_000_000_000);
    expect(mcap.milestone.targetLabel).toBe('$10B');
    expect(mcap.milestone.progressPct).toBe(75);

    const pack = await client.raidPack('pepe');
    expect(pack.count).toBe(6);

    const mascotPack = await client.raidPack(SOLANA_CA, TINY_PNG_DATA_URI);
    const image = mascotPack.stickers[0]?.layers.find((l) => l.type === 'asset-image');
    expect(image && 'customImageUrl' in image ? image.customImageUrl : null).toBe(
      TINY_PNG_DATA_URI,
    );
  });

  it('generates NFT mood stickers, floor battles and meme packs', async () => {
    const { client } = createTestApi();

    const mood = await client.autoMood('pudgy-penguins');
    expect(mood.nft.name).toBe('Pudgy Penguins');

    const battle = await client.floorBattle('pudgy-penguins', 'bored-ape-yacht-club');
    expect(battle.winner).toBe('left');

    const pack = await client.memePack('pudgy-penguins');
    expect(pack.count).toBe(6);
    expect(pack.nft.id).toBe('pudgy-penguins');
  });

  it('renders specs and fetches GET render URLs as real images', async () => {
    const { client } = createTestApi();
    const { spec } = await client.raidSticker('pepe');

    const rendered = await client.render(spec, { format: 'png', size: 256 });
    expect(rendered.contentType).toBe('image/png');
    expect(startsWith(rendered.bytes, PNG_SIGNATURE)).toBe(true);

    const viaUrl = await client.fetchImage(client.links.flip('pepe', 'wif', 'png', { size: 128 }));
    expect(viaUrl.contentType).toBe('image/png');

    const quick = await client.quickSticker({ coin: 'pepe', finish: 'holo' }, { size: 128 });
    expect(startsWith(quick.bytes, PNG_SIGNATURE)).toBe(true);

    await expect(client.fetchImage('https://evil.example/x.png')).rejects.toThrow(/non-SlapFace/);
  });

  it('creates share links whose landing page carries the OG card', async () => {
    const { client, app } = createTestApi();
    const { spec } = await client.raidSticker('pepe');

    const share = await client.share(spec);
    expect(share.ok).toBe(true);
    expect(share.url).toBe(`${TEST_BASE_URL}/m/${share.id}`);
    expect(share.ttlDays).toBe(14);

    const landing = await app.request(new URL(share.url).pathname);
    expect(landing.status).toBe(200);
    expect(await landing.text()).toContain(`/api/v1/shares/${share.id}/og.png`);
  });

  it('simulates bot commands', async () => {
    const { client } = createTestApi();
    const res = await client.simulateBotCommand('/flip pepe wif gif');
    expect(res.kind).toBe('flip');
    expect(res.imageUrl).toContain('format=gif');
    expect(res.remixUrl).toBe(`${TEST_BASE_URL}/flip/pepe/dogwifcoin`);
  });
});

describe('SlapFaceClient errors', () => {
  it('surfaces API error codes and validation details', async () => {
    const { client } = createTestApi();

    await expect(client.getNft('does-not-exist')).rejects.toMatchObject({
      name: 'SlapFaceApiError',
      status: 404,
    });

    const invalid = await client.share({ nope: true }).catch((e: unknown) => e);
    expect(invalid).toBeInstanceOf(SlapFaceApiError);
    expect((invalid as SlapFaceApiError).code).toBe('VALIDATION_ERROR');
    expect((invalid as SlapFaceApiError).status).toBe(400);
  });

  it('wraps network failures and non-JSON error pages', async () => {
    const offline = new SlapFaceClient({
      baseUrl: TEST_BASE_URL,
      fetch: async () => {
        throw new TypeError('fetch failed');
      },
    });
    await expect(offline.trending()).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 503 });

    const gateway = new SlapFaceClient({
      baseUrl: TEST_BASE_URL,
      fetch: async () => new Response('<html>An error occurred</html>', { status: 504 }),
    });
    await expect(gateway.trending()).rejects.toMatchObject({
      code: 'HTTP_504',
      message: expect.stringContaining('An error occurred'),
    });
  });

  it('times out slow requests', async () => {
    const slow = new SlapFaceClient({
      baseUrl: TEST_BASE_URL,
      timeoutMs: 20,
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    });
    await expect(slow.trending()).rejects.toMatchObject({ code: 'TIMEOUT', status: 504 });
  });
});
