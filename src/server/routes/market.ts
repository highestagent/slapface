import { Hono } from 'hono';
import {
  computeMcapMilestone,
  getMemecoinMcap,
  getMemecoinSourceSpec,
} from '../../shared/sticker/index.js';
import type { CoinGeckoClient } from '../services/coingecko.js';
import type { ImageProxyService } from '../services/image-proxy.js';

export function createMarketRoutes(coingecko: CoinGeckoClient, imageProxy: ImageProxyService) {
  const router = new Hono();

  router.get('/health', async (c) => {
    let pingOk = false;
    let geckoSays: string | undefined;
    try {
      const ping = await coingecko.ping();
      pingOk = ping.ok;
      geckoSays = ping.geckoSays;
    } catch {
      pingOk = false;
    }

    return c.json({
      status: 'ok',
      service: 'slapface',
      coingecko: {
        connected: pingOk,
        geckoSays,
      },
      cache: coingecko.getCacheStats(),
    });
  });

  router.get('/search', async (c) => {
    const q = c.req.query('q') ?? c.req.query('query') ?? '';
    const results = await coingecko.search(q);
    return c.json({ query: q, ...results });
  });

  router.get('/coins/markets', async (c) => {
    const vsCurrency = c.req.query('vs_currency') ?? 'usd';
    const rawIds = c.req.query('ids');
    const ids = rawIds
      ? rawIds
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    const category = c.req.query('category') || undefined;
    const order = c.req.query('order') || 'market_cap_desc';
    const perPage = Number(c.req.query('per_page') ?? 20);
    const page = Number(c.req.query('page') ?? 1);
    const sparkline = c.req.query('sparkline') !== 'false';

    const coins = await coingecko.getCoinsMarkets({
      vsCurrency,
      ids,
      category,
      order,
      perPage: Number.isFinite(perPage) ? perPage : 20,
      page: Number.isFinite(page) ? page : 1,
      sparkline,
    });

    c.header('Cache-Control', 'public, max-age=45, s-maxage=60, stale-while-revalidate=180');
    return c.json({ vsCurrency, count: coins.length, coins });
  });

  router.get('/coins/:id', async (c) => {
    const id = c.req.param('id');
    const vsCurrency = c.req.query('vs_currency') ?? 'usd';
    const coin = await coingecko.getCoinById(id, vsCurrency);
    return c.json({ coin });
  });

  router.get('/coins/:id/chart', async (c) => {
    const id = c.req.param('id');
    const vsCurrency = c.req.query('vs_currency') ?? 'usd';
    const days = c.req.query('days') ?? '7';
    const chart = await coingecko.getCoinMarketChart(id, vsCurrency, days);
    return c.json({ id, vsCurrency, days, ...chart });
  });

  router.get('/nfts', async (c) => {
    const perPage = Number(c.req.query('per_page') ?? 40);
    const page = Number(c.req.query('page') ?? 1);
    const nfts = await coingecko.getNftsList({
      perPage: Number.isFinite(perPage) ? perPage : 40,
      page: Number.isFinite(page) ? page : 1,
    });
    return c.json({ count: nfts.length, nfts });
  });

  router.get('/nfts/markets', async (c) => {
    const assetPlatformId = c.req.query('asset_platform_id') || undefined;
    const rawOrder = c.req.query('order') || 'market_cap_usd_desc';
    const allowedOrders = new Set([
      'market_cap_usd_desc',
      'market_cap_usd_asc',
      'h24_volume_usd_desc',
      'h24_volume_usd_asc',
      'h24_volume_native_desc',
      'h24_volume_native_asc',
    ]);
    const order = (allowedOrders.has(rawOrder) ? rawOrder : 'market_cap_usd_desc') as Parameters<
      CoinGeckoClient['getNftsMarkets']
    >[0] extends { order?: infer O }
      ? O
      : never;
    const perPage = Number(c.req.query('per_page') ?? 24);
    const page = Number(c.req.query('page') ?? 1);

    const payload = await coingecko.getNftsMarkets({
      assetPlatformId,
      order,
      perPage: Number.isFinite(perPage) ? perPage : 24,
      page: Number.isFinite(page) ? page : 1,
    });

    c.header('Cache-Control', 'public, max-age=60, s-maxage=90, stale-while-revalidate=240');
    return c.json({
      source: payload.source,
      page: Number.isFinite(page) ? Math.max(1, page) : 1,
      order,
      assetPlatformId: assetPlatformId ?? null,
      count: payload.nfts.length,
      nfts: payload.nfts,
    });
  });

  router.get('/nfts/:id', async (c) => {
    const id = c.req.param('id');
    const nft = await coingecko.getNftById(id);
    return c.json({ nft });
  });

  router.get('/trending', async (c) => {
    const trending = await coingecko.getTrending();
    c.header('Cache-Control', 'public, max-age=60, s-maxage=90, stale-while-revalidate=180');
    return c.json(trending);
  });

  router.get('/global', async (c) => {
    const global = await coingecko.getGlobal();
    c.header('Cache-Control', 'public, max-age=60, s-maxage=90, stale-while-revalidate=180');
    return c.json({ global });
  });

  router.get('/memecoins/markets', async (c) => {
    const order = c.req.query('order') || 'market_cap_desc';
    const perPage = Number(c.req.query('per_page') ?? 24);
    const page = Number(c.req.query('page') ?? 1);
    const coins = await coingecko.getCoinsMarkets({
      vsCurrency: 'usd',
      category: 'meme-token',
      order,
      perPage: Number.isFinite(perPage) ? Math.min(50, Math.max(1, perPage)) : 24,
      page: Number.isFinite(page) ? Math.max(1, page) : 1,
      sparkline: true,
    });
    c.header('Cache-Control', 'public, max-age=45, s-maxage=60, stale-while-revalidate=180');
    return c.json({ category: 'meme-token', count: coins.length, coins });
  });

  router.get('/memecoins/resolve', async (c) => {
    const q = (c.req.query('q') ?? c.req.query('query') ?? '').trim();
    const token = await coingecko.resolveMemecoinTarget(q);
    const sourceSpec = getMemecoinSourceSpec(token);
    const milestone = computeMcapMilestone(getMemecoinMcap(token));
    c.header('Cache-Control', 'public, max-age=30, s-maxage=45, stale-while-revalidate=120');
    return c.json({
      query: q,
      token,
      sourceSpec,
      milestone,
    });
  });

  router.get('/onchain/search', async (c) => {
    const q = c.req.query('q') ?? c.req.query('query') ?? '';
    const pools = await coingecko.searchOnchainPools(q);
    return c.json({ query: q, count: pools.length, pools });
  });

  router.get('/onchain/networks/:network/tokens/:address', async (c) => {
    const network = c.req.param('network');
    const address = c.req.param('address');
    const token = await coingecko.getOnchainToken(network, address);
    return c.json({ token });
  });

  router.get('/assets/image', async (c) => {
    const url = c.req.query('url');
    if (!url) {
      return c.json(
        { error: { code: 'MISSING_URL', message: 'Query parameter "url" is required.' } },
        400,
      );
    }

    const image = await imageProxy.fetchImage(url);
    return new Response(new Uint8Array(image.buffer), {
      status: 200,
      headers: {
        'Content-Type': image.contentType,
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    });
  });

  return router;
}
