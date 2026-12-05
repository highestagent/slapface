import { unzipSync } from 'fflate';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { STARTER_RECIPES, renderStickerSvg, type ResolvedSourceMap } from '../../../shared/sticker';
import { TtlCache } from '../cache';
import { CoinGeckoClient } from '../coingecko';
import { ImageProxyError, validateAllowedImageUrl } from '../image-proxy';
import { buildStickerPackZip, rasterizeStickerSvg } from '../rasterizer';

const SAMPLE_SOURCES: ResolvedSourceMap = {
  'coin:bitcoin': {
    kind: 'coin',
    id: 'bitcoin',
    name: 'Bitcoin',
    symbol: 'btc',
    vsCurrency: 'usd',
    imageUrl: null,
    currentPrice: 94726.5,
    priceChange24h: 3.42,
    priceChange7d: 7.1,
    marketCap: 1890000000000,
    marketCapRank: 1,
    volume24h: 31600000000,
    athChangePercentage: -10.5,
    circulatingSupply: 19800000,
    sparkline7d: [90000, 91500, 93200, 94726.5],
    lastUpdated: '2026-12-05T12:00:00Z',
  },
};

describe('TtlCache', () => {
  it('caches values and deduplicates concurrent in-flight loads', async () => {
    const cache = new TtlCache(10);
    let calls = 0;

    const loader = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return { price: 100 };
    };

    const [a, b, c] = await Promise.all([
      cache.getOrLoad('btc', 5000, loader),
      cache.getOrLoad('btc', 5000, loader),
      cache.getOrLoad('btc', 5000, loader),
    ]);

    expect(calls).toBe(1);
    expect(a).toEqual({ price: 100 });
    expect(b).toEqual({ price: 100 });
    expect(c).toEqual({ price: 100 });
    expect(cache.get('btc')).toEqual({ price: 100 });
  });
});

describe('ImageProxyService URL allowlist', () => {
  it('accepts CoinGecko CDN URLs and rejects arbitrary or non-HTTPS hosts', () => {
    expect(
      validateAllowedImageUrl('https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png')
        .hostname,
    ).toBe('coin-images.coingecko.com');

    expect(() => validateAllowedImageUrl('http://coin-images.coingecko.com/a.png')).toThrow(
      ImageProxyError,
    );
    expect(() => validateAllowedImageUrl('https://127.0.0.1/secret.png')).toThrow(ImageProxyError);
    expect(() => validateAllowedImageUrl('https://evil.example.com/x.png')).toThrow(
      ImageProxyError,
    );
  });
});

describe('CoinGeckoClient', () => {
  it('sends Demo header and auto-switches to Pro on error code 10010', async () => {
    const seenRequests: Array<{ url: string; headers: Record<string, string> }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      seenRequests.push({ url, headers });

      if (url.startsWith('https://api.coingecko.com')) {
        return new Response(
          JSON.stringify({ status: { error_code: 10010, error_message: 'Use Pro URL' } }),
          { status: 401, headers: { 'content-type': 'application/json' } },
        );
      }

      return new Response(JSON.stringify({ gecko_says: '(V3) To the Moon!' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    const client = new CoinGeckoClient({
      apiKey: 'CG-TEST-FAKE-KEY',
      plan: 'auto',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const ping = await client.ping();
    expect(ping.ok).toBe(true);
    expect(ping.mode).toBe('pro');
    expect(seenRequests).toHaveLength(2);
    expect(seenRequests[0]?.headers['x-cg-demo-api-key']).toBe('CG-TEST-FAKE-KEY');
    expect(seenRequests[1]?.url).toContain('pro-api.coingecko.com');
    expect(seenRequests[1]?.headers['x-cg-pro-api-key']).toBe('CG-TEST-FAKE-KEY');
  });

  it('handles concurrent Demo-to-Pro auto-switches without failing in-flight siblings', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      await new Promise((r) => setTimeout(r, 10));

      if (url.startsWith('https://api.coingecko.com')) {
        return new Response(
          JSON.stringify({
            error_code: 10010,
            error_message:
              'If you are using Pro API key, please change your root URL from api.coingecko.com to pro-api.coingecko.com',
          }),
          { status: 400, headers: { 'content-type': 'application/json' } },
        );
      }

      if (url.includes('/ping')) {
        return new Response(JSON.stringify({ gecko_says: '(V3) To the Moon!' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }

      return new Response(
        JSON.stringify([{ id: 'bitcoin', symbol: 'btc', name: 'Bitcoin', current_price: 94000 }]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    });

    const client = new CoinGeckoClient({
      apiKey: 'CG-TEST-PRO-KEY',
      plan: 'auto',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const [ping, markets] = await Promise.all([
      client.ping(),
      client.getCoinsMarkets({ ids: ['bitcoin'], vsCurrency: 'usd' }),
    ]);

    expect(ping.ok).toBe(true);
    expect(markets[0]?.id).toBe('bitcoin');
    expect(client.getActiveMode()).toBe('pro');
  });

  it('falls back to curated live NFT details if /nfts/markets requires a higher plan', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/nfts/markets')) {
        return new Response(
          JSON.stringify({ status: { error_message: 'Analyst plan and above' } }),
          { status: 403, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('/nfts/pudgy-penguins')) {
        return new Response(
          JSON.stringify({
            id: 'pudgy-penguins',
            name: 'Pudgy Penguins',
            symbol: 'PPG',
            asset_platform_id: 'ethereum',
            image: { small_2x: 'https://coin-images.coingecko.com/pudgy.png' },
            native_currency_symbol: 'ETH',
            floor_price: { native_currency: 1.95, usd: 4900 },
            floor_price_24h_percentage_change: { usd: -5.2 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    });

    const client = new CoinGeckoClient({
      plan: 'keyless',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const res = await client.getNftsMarkets({ assetPlatformId: 'ethereum' });
    expect(res.source).toBe('fallback');
    expect(res.nfts).toHaveLength(1);
    expect(res.nfts[0]?.id).toBe('pudgy-penguins');
    expect(res.nfts[0]?.imageUrl).toBe('https://coin-images.coingecko.com/pudgy.png');
  });

  it('uses GeckoTerminal base URL for onchain calls in keyless mode', async () => {
    const urls: string[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    const client = new CoinGeckoClient({
      plan: 'keyless',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await client.searchOnchainPools('pepe');
    expect(urls[0]).toContain('https://api.geckoterminal.com/api/v2/search/pools');
  });
});

describe('rasterizer and pack exporter', () => {
  it('renders transparent 512x512 PNG and WebP stickers and packages a valid ZIP', async () => {
    const recipe = STARTER_RECIPES.find((r) => r.id === 'btc-moon-pack')!;
    const svg = renderStickerSvg(recipe.spec, SAMPLE_SOURCES, { size: 512 });

    const png = await rasterizeStickerSvg(svg, 'png', 512);
    const pngMeta = await sharp(png.buffer).metadata();
    expect(png.contentType).toBe('image/png');
    expect(pngMeta.width).toBe(512);
    expect(pngMeta.height).toBe(512);
    expect(pngMeta.hasAlpha).toBe(true);

    const webp = await rasterizeStickerSvg(svg, 'webp', 512);
    const webpMeta = await sharp(webp.buffer).metadata();
    expect(webp.contentType).toBe('image/webp');
    expect(webpMeta.width).toBe(512);
    expect(webpMeta.height).toBe(512);
    expect(webpMeta.hasAlpha).toBe(true);

    const zipBuf = await buildStickerPackZip({
      name: 'my-crypto-pack',
      format: 'all',
      size: 512,
      items: [{ spec: recipe.spec, svg }],
    });

    const unpacked = unzipSync(new Uint8Array(zipBuf));
    const names = Object.keys(unpacked).sort();
    expect(names).toEqual([
      '01-bitcoin-moon-pack.png',
      '01-bitcoin-moon-pack.svg',
      '01-bitcoin-moon-pack.webp',
      'pack.json',
    ]);
  });
});
