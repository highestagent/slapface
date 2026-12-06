import { unzipSync } from 'fflate';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import vercelHandler from '../../../api/index.js';
import { createSticker } from '../../shared/sticker/index.js';
import { createApp } from '../app.js';
import { CoinGeckoClient } from '../services/coingecko.js';
import { ImageProxyService } from '../services/image-proxy.js';

function createMockFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes('/ping')) {
      return new Response(JSON.stringify({ gecko_says: '(V3) To the Moon!' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.includes('/search/trending')) {
      return new Response(
        JSON.stringify({
          coins: [
            {
              item: {
                id: 'bitcoin',
                name: 'Bitcoin',
                symbol: 'BTC',
                score: 0,
                data: { price: 94726.5, price_change_percentage_24h: { usd: 3.42 } },
              },
            },
          ],
          nfts: [],
          categories: [],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes('/search?')) {
      return new Response(
        JSON.stringify({
          coins: [{ id: 'bitcoin', name: 'Bitcoin', symbol: 'BTC', market_cap_rank: 1 }],
          nfts: [{ id: 'pudgy-penguins', name: 'Pudgy Penguins', symbol: 'PPG' }],
          categories: [],
          exchanges: [],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes('/coins/markets')) {
      return new Response(
        JSON.stringify([
          {
            id: 'bitcoin',
            symbol: 'btc',
            name: 'Bitcoin',
            image: null,
            current_price: 94726.5,
            market_cap: 1890000000000,
            market_cap_rank: 1,
            total_volume: 31600000000,
            price_change_percentage_24h: 3.42,
            price_change_percentage_7d_in_currency: 8.15,
            ath_change_percentage: -12.4,
            circulating_supply: 19800000,
            sparkline_in_7d: { price: [91000, 92000, 93500, 94726.5] },
            last_updated: '2026-12-05T12:00:00Z',
          },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes('/nfts/markets')) {
      return new Response(
        JSON.stringify([
          {
            id: 'cryptopunks',
            name: 'CryptoPunks',
            symbol: 'PUNK',
            asset_platform_id: 'ethereum',
            image: {
              small_2x:
                'https://coin-images.coingecko.com/nft_contracts/images/270/small_2x/cryptopunks.png',
            },
            native_currency_symbol: 'ETH',
            floor_price: { native_currency: 39.5, usd: 118500 },
            market_cap: { usd: 1185000000 },
            volume_24h: { usd: 2150000 },
            floor_price_24h_percentage_change: { usd: 2.85 },
            number_of_unique_addresses: 3820,
            total_supply: 9999,
          },
          {
            id: 'pudgy-penguins',
            name: 'Pudgy Penguins',
            symbol: 'PPG',
            asset_platform_id: 'ethereum',
            image: {
              small_2x:
                'https://coin-images.coingecko.com/nft_contracts/images/370/small_2x/pudgy-penguins.png',
            },
            native_currency_symbol: 'ETH',
            floor_price: { native_currency: 11.45, usd: 39160 },
            market_cap: { usd: 348000000 },
            volume_24h: { usd: 890000 },
            floor_price_24h_percentage_change: { usd: 4.18 },
            number_of_unique_addresses: 5174,
            total_supply: 8888,
          },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes('/nfts/bored-ape-yacht-club')) {
      return new Response(
        JSON.stringify({
          id: 'bored-ape-yacht-club',
          name: 'Bored Ape Yacht Club',
          symbol: 'BAYC',
          asset_platform_id: 'ethereum',
          image: { small_2x: null, small: null },
          banner_image: null,
          native_currency_symbol: 'ETH',
          market_cap_rank: 2,
          floor_price: { native_currency: 5.5, usd: 18500 },
          market_cap: { usd: 185000000 },
          volume_24h: { usd: 420000 },
          floor_price_24h_percentage_change: { usd: -14.2 },
          floor_price_7d_percentage_change: { usd: -8.1 },
          number_of_unique_addresses: 5400,
          total_supply: 10000,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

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
          market_cap_rank: 3,
          floor_price: { native_currency: 11.45, usd: 39160 },
          market_cap: { usd: 348000000 },
          volume_24h: { usd: 890000 },
          floor_price_24h_percentage_change: { usd: 4.18 },
          floor_price_7d_percentage_change: { usd: 9.2 },
          number_of_unique_addresses: 5174,
          total_supply: 8888,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes('/global')) {
      return new Response(
        JSON.stringify({
          data: {
            active_cryptocurrencies: 16420,
            total_market_cap: { usd: 3420000000000 },
            total_volume: { usd: 142000000000 },
            market_cap_percentage: { btc: 55.2, eth: 12.1 },
            market_cap_change_percentage_24h_usd: 2.34,
            fear_and_greed_index: { value: 72, sentiment: 'greed' },
          },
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

function buildTestApp() {
  const mockFetch = createMockFetch();
  const coingecko = new CoinGeckoClient({
    apiKey: 'CG-MOCK-KEY',
    fetchImpl: mockFetch as unknown as typeof fetch,
  });
  const imageProxy = new ImageProxyService({
    fetchImpl: mockFetch as unknown as typeof fetch,
  });
  return createApp({ coingecko, imageProxy });
}

describe('GeckoStamp REST API (/api/v1)', () => {
  it('returns health without leaking API keys and serves presets', async () => {
    const app = buildTestApp();
    const healthRes = await app.request('/api/v1/health');
    expect(healthRes.status).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).toBe('ok');
    expect(healthJson.coingecko.connected).toBe(true);
    expect(healthJson.coingecko.mode).toBeUndefined();
    expect(JSON.stringify(healthJson)).not.toContain('CG-MOCK-KEY');

    const presetsRes = await app.request('/api/v1/stickers/presets');
    expect(presetsRes.status).toBe(200);
    const presetsJson = await presetsRes.json();
    expect(presetsJson.recipes.length).toBeGreaterThanOrEqual(6);
    expect(presetsJson.shapes).toContain('die-cut-card');
  });

  it('serves search, coins, NFTs, and global data cleanly', async () => {
    const app = buildTestApp();

    const searchRes = await app.request('/api/v1/search?q=pudgy');
    expect(searchRes.status).toBe(200);
    const searchJson = await searchRes.json();
    expect(searchJson.coins[0].id).toBe('bitcoin');
    expect(searchJson.nfts[0].id).toBe('pudgy-penguins');

    const nftRes = await app.request('/api/v1/nfts/pudgy-penguins');
    expect(nftRes.status).toBe(200);
    const nftJson = await nftRes.json();
    expect(nftJson.nft.floorPriceNative).toBe(11.45);
    expect(nftJson.nft.uniqueAddresses).toBe(5174);

    const nftMarketsRes = await app.request(
      '/api/v1/nfts/markets?asset_platform_id=ethereum&order=market_cap_usd_desc&per_page=10',
    );
    expect(nftMarketsRes.status).toBe(200);
    const nftMarketsJson = await nftMarketsRes.json();
    expect(nftMarketsJson.source).toBe('markets');
    expect(nftMarketsJson.count).toBe(2);
    expect(nftMarketsJson.nfts[0].id).toBe('cryptopunks');
    expect(nftMarketsJson.nfts[0].imageUrl).toContain('cryptopunks.png');
    expect(nftMarketsJson.nfts[0].floorPriceNative).toBe(39.5);

    const globalRes = await app.request('/api/v1/global');
    expect(globalRes.status).toBe(200);
    const globalJson = await globalRes.json();
    expect(globalJson.global.fearAndGreed.value).toBe(72);
  });

  it('renders quick stickers in SVG and transparent 512px WebP', async () => {
    const app = buildTestApp();

    const svgRes = await app.request(
      '/api/v1/stickers/quick?coin=bitcoin&nft=pudgy-penguins&finish=holo&format=svg',
    );
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers.get('content-type')).toContain('image/svg+xml');
    const svgText = await svgRes.text();
    expect(svgText).toContain('$94,726');
    expect(svgText).toContain('11');

    const webpRes = await app.request(
      '/api/v1/stickers/quick?coin=bitcoin&finish=vinyl&format=webp&size=512',
    );
    expect(webpRes.status).toBe(200);
    expect(webpRes.headers.get('content-type')).toBe('image/webp');
    const buf = Buffer.from(await webpRes.arrayBuffer());
    const meta = await sharp(buf).metadata();
    expect(meta.width).toBe(512);
    expect(meta.height).toBe(512);
    expect(meta.hasAlpha).toBe(true);
  });

  it('renders composable JSON specs and exports multi-sticker ZIP packs', async () => {
    const app = buildTestApp();
    const spec = createSticker({ title: 'BTC × Pudgy Composable' })
      .useCoin('bitcoin')
      .useNft('pudgy-penguins')
      .shell({ shape: 'squircle', finish: 'gloss', palette: 'gecko-mint' })
      .addIdentity({ sourceId: 'coin:bitcoin' })
      .addPrice({ sourceId: 'coin:bitcoin' })
      .addPrice({ sourceId: 'nft:pudgy-penguins', currencyMode: 'native', size: 'sm' })
      .addStamp({ text: 'LIVE' })
      .build();

    const renderRes = await app.request('/api/v1/stickers/render', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ spec, format: 'png', size: 512 }),
    });
    expect(renderRes.status).toBe(200);
    expect(renderRes.headers.get('content-type')).toBe('image/png');
    expect(renderRes.headers.get('x-data-sources')).toBe('coin:bitcoin,nft:pudgy-penguins');

    const packRes = await app.request('/api/v1/stickers/pack', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'lord-agent-pack',
        format: 'webp',
        size: 512,
        stickers: [spec],
      }),
    });
    expect(packRes.status).toBe(200);
    expect(packRes.headers.get('content-type')).toBe('application/zip');
    const zipEntries = unzipSync(new Uint8Array(await packRes.arrayBuffer()));
    expect(Object.keys(zipEntries).sort()).toEqual(['01-btc-pudgy-composable.webp', 'pack.json']);
  });

  it('generates a 6-sticker viral NFT meme pack via GET /api/v1/stickers/meme-pack/:nftId', async () => {
    const app = buildTestApp();
    const jsonRes = await app.request('/api/v1/stickers/meme-pack/pudgy-penguins');
    expect(jsonRes.status).toBe(200);
    const jsonBody = await jsonRes.json();
    expect(jsonBody.count).toBe(6);
    expect(jsonBody.stickers).toHaveLength(6);

    const zipRes = await app.request(
      '/api/v1/stickers/meme-pack/pudgy-penguins?download=zip&format=webp',
    );
    expect(zipRes.status).toBe(200);
    expect(zipRes.headers.get('content-type')).toBe('application/zip');
    const entries = Object.keys(unzipSync(new Uint8Array(await zipRes.arrayBuffer())));
    expect(entries).toContain('pack.json');
    expect(entries.filter((f) => f.endsWith('.webp'))).toHaveLength(6);
  });

  it('serves Auto-Mood and Floor Battle VS routes in JSON, animated GIF, and animated WebP', async () => {
    const app = buildTestApp();

    const moodJsonRes = await app.request('/api/v1/stickers/auto-mood/pudgy-penguins');
    expect(moodJsonRes.status).toBe(200);
    const moodBody = await moodJsonRes.json();
    expect(moodBody.mood.tier).toBe('green');
    expect(moodBody.spec.shell.animation).toBe('bounce');

    const gifRes = await app.request(
      '/api/v1/stickers/auto-mood/pudgy-penguins?format=gif&size=256',
    );
    expect(gifRes.status).toBe(200);
    expect(gifRes.headers.get('content-type')).toBe('image/gif');
    expect(gifRes.headers.get('x-market-mood')).toBe('green');
    const gifMeta = await sharp(Buffer.from(await gifRes.arrayBuffer()), {
      animated: true,
    }).metadata();
    expect(gifMeta.format).toBe('gif');
    expect(gifMeta.pages).toBeGreaterThanOrEqual(8);
    expect(gifMeta.hasAlpha).toBe(true);

    const vsJsonRes = await app.request(
      '/api/v1/stickers/vs?a=pudgy-penguins&b=bored-ape-yacht-club',
    );
    expect(vsJsonRes.status).toBe(200);
    const vsBody = await vsJsonRes.json();
    expect(vsBody.winner).toBe('left');
    expect(vsBody.headline).toBe('MOGGED!!');

    const awebpRes = await app.request(
      '/api/v1/stickers/vs?a=pudgy-penguins&b=bored-ape-yacht-club&format=awebp&size=256',
    );
    expect(awebpRes.status).toBe(200);
    expect(awebpRes.headers.get('content-type')).toBe('image/webp');
    expect(awebpRes.headers.get('x-battle-winner')).toBe('left');
    const awebpMeta = await sharp(Buffer.from(await awebpRes.arrayBuffer()), {
      animated: true,
    }).metadata();
    expect(awebpMeta.format).toBe('webp');
    expect(awebpMeta.pages).toBeGreaterThanOrEqual(8);
    expect(awebpMeta.hasAlpha).toBe(true);
  });

  it('returns structured error envelopes on invalid payloads and blocked image hosts', async () => {
    const app = buildTestApp();

    const invalidRes = await app.request('/api/v1/stickers/render', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ spec: { layers: [] } }),
    });
    expect(invalidRes.status).toBe(400);
    const invalidJson = await invalidRes.json();
    expect(invalidJson.error.code).toBe('VALIDATION_ERROR');

    const ssrfRes = await app.request(
      '/api/v1/assets/image?url=https%3A%2F%2F169.254.169.254%2Flatest%2Fmeta-data',
    );
    expect(ssrfRes.status).toBe(403);
    const ssrfJson = await ssrfRes.json();
    expect(ssrfJson.error.code).toBe('IMAGE_HOST_NOT_ALLOWED');
  });

  it('exposes a Web Standard Vercel serverless fetch handler in api/index.ts', async () => {
    const req = new Request('https://geckostamp.vercel.app/api/v1/stickers/presets');
    const res = await vercelHandler.fetch(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.recipes)).toBe(true);
    expect(json.shapes).toContain('freeform');
  });
});
