import { Hono } from 'hono';
import { z } from 'zod';
import {
  escapeXml,
  generateAutoMoodSticker,
  generateFloorBattleSticker,
  generateMemecoinAutoMood,
  generateMemecoinFlipBattle,
  stickerSpecSchema,
  truncateText,
} from '../../shared/sticker/index.js';
import type { CoinGeckoClient } from '../services/coingecko.js';
import type { ImageProxyService } from '../services/image-proxy.js';
import { renderOgCardPng } from '../services/og-card.js';
import {
  ShareRateLimiter,
  ShareStoreError,
  isValidShareId,
  type ShareStore,
} from '../services/share-store.js';
import { resolveStickerSources } from '../services/source-resolver.js';

const createShareSchema = z.object({
  spec: stickerSpecSchema,
});

function getPublicOrigin(reqUrl: string): string {
  const configured = (process.env.PUBLIC_BASE_URL ?? '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  const vercelHost = (
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    ''
  ).trim();
  if (vercelHost) {
    return vercelHost.startsWith('http')
      ? vercelHost.replace(/\/+$/, '')
      : `https://${vercelHost.replace(/\/+$/, '')}`;
  }
  try {
    return new URL(reqUrl).origin;
  } catch {
    return 'http://localhost:3001';
  }
}

function getClientIp(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  return headers.get('x-real-ip')?.trim() || 'local';
}

function buildShareHtmlPage(params: {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImageUrl: string;
  redirectTarget: string;
}): string {
  const safeTitle = escapeXml(truncateText(params.title, 70));
  const safeDesc = escapeXml(truncateText(params.description, 160));
  const safeUrl = escapeXml(params.canonicalUrl);
  const safeImg = escapeXml(params.ogImageUrl);
  const safeTargetAttr = escapeXml(params.redirectTarget);
  const safeTargetJs = JSON.stringify(params.redirectTarget);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle} — SlapFace</title>
    <meta name="description" content="${safeDesc}" />
    <link rel="icon" href="/favicon.ico" sizes="48x48" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="SlapFace" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:image" content="${safeImg}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImg}" />
    <script>window.location.replace(${safeTargetJs});</script>
  </head>
  <body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#2F6BFF;color:#fff;font-family:system-ui,-apple-system,sans-serif;">
    <div style="text-align:center;padding:24px;">
      <p style="font-size:20px;font-weight:700;margin:0 0 12px;">Opening SlapFace…</p>
      <a href="${safeTargetAttr}" style="color:#FFD43B;font-weight:700;">Tap here if not redirected</a>
    </div>
  </body>
</html>`;
}

export function createShareApiRoutes(
  store: ShareStore,
  coingecko: CoinGeckoClient,
  imageProxy: ImageProxyService,
) {
  const router = new Hono();
  const rateLimiter = new ShareRateLimiter(25, 60_000);

  /**
   * POST /api/v1/shares
   * Stores a compact, content-deduplicated StickerSpec with automatic 14-day TTL
   * and returns a clean short link (`/m/:id`) + dynamic OG image URL.
   */
  router.post('/shares', async (c) => {
    const ip = getClientIp(c.req.raw.headers);
    if (!rateLimiter.allow(ip)) {
      return c.json(
        {
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many share links created — please wait a moment and try again.',
          },
        },
        429,
      );
    }

    const body = await c.req.json();
    const { spec } = createShareSchema.parse(body);
    const record = await store.save(spec);
    const origin = getPublicOrigin(c.req.url);

    return c.json(
      {
        ok: true,
        id: record.id,
        url: `${origin}/m/${record.id}`,
        ogImageUrl: `${origin}/api/v1/shares/${record.id}/og.png`,
        expiresAt: new Date(record.expiresAt).toISOString(),
        ttlDays: store.ttlDays,
        backend: store.backend,
      },
      201,
    );
  });

  /**
   * GET /api/v1/shares/cleanup
   * Scheduled daily via Vercel Cron (`0 4 * * *`) to enforce TTL expiry and max-share cap.
   */
  router.get('/shares/cleanup', async (c) => {
    const expectedSecret = (process.env.CRON_SECRET ?? '').trim();
    if (expectedSecret) {
      const auth = c.req.header('authorization') ?? '';
      if (auth !== `Bearer ${expectedSecret}`) {
        return c.json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized.' } }, 401);
      }
    }
    const summary = await store.cleanup();
    return c.json({ ok: true, ...summary });
  });

  /**
   * GET /api/v1/shares/:id
   * Fetches the StickerSpec for a short share ID (returns 404 if missing or expired).
   */
  router.get('/shares/:id', async (c) => {
    const id = c.req.param('id').trim();
    if (!isValidShareId(id)) {
      return c.json({ error: { code: 'INVALID_SHARE_ID', message: 'Invalid share ID.' } }, 400);
    }
    const record = await store.get(id);
    if (!record) {
      return c.json(
        {
          error: {
            code: 'SHARE_NOT_FOUND',
            message: 'This shared meme link has expired or does not exist.',
          },
        },
        404,
      );
    }
    c.header('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return c.json({
      ok: true,
      id: record.id,
      spec: record.spec,
      expiresAt: new Date(record.expiresAt).toISOString(),
    });
  });

  /**
   * GET /api/v1/shares/:id/og.png
   * On-demand 1200x630 OpenGraph / Twitter card PNG, Edge-cached for 24h (zero image blob bloat!).
   */
  router.get('/shares/:id/og.png', async (c) => {
    const id = c.req.param('id').trim();
    if (!isValidShareId(id)) {
      return c.text('Invalid share ID', 400);
    }
    const record = await store.get(id);
    if (!record) {
      return c.text('Share not found or expired', 404);
    }
    const resolved = await resolveStickerSources(record.spec.sources, coingecko, imageProxy, {
      inlineImages: true,
    });
    const png = await renderOgCardPng(record.spec, resolved);
    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  });

  /**
   * Zero-storage dynamic OG cards for clean semantic links (`/nft/:nftId` & `/vs/:left/:right`).
   */
  router.get('/og/nft/:nftId', async (c) => {
    const nftId = c.req
      .param('nftId')
      .replace(/\.png$/i, '')
      .trim();
    const nft = await coingecko.getNftById(nftId);
    const mood = generateAutoMoodSticker(nft);
    const resolved = await resolveStickerSources(mood.spec.sources, coingecko, imageProxy, {
      inlineImages: true,
    });
    const png = await renderOgCardPng(mood.spec, resolved);
    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
      },
    });
  });

  router.get('/og/vs', async (c) => {
    const a = (c.req.query('a') ?? 'pudgy-penguins').trim();
    const b = (c.req.query('b') ?? 'bored-ape-yacht-club').trim();
    const [left, right] = await Promise.all([coingecko.getNftById(a), coingecko.getNftById(b)]);
    const battle = generateFloorBattleSticker(left, right);
    const resolved = await resolveStickerSources(battle.spec.sources, coingecko, imageProxy, {
      inlineImages: true,
    });
    const png = await renderOgCardPng(battle.spec, resolved);
    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
      },
    });
  });

  router.get('/og/coin/:query', async (c) => {
    const rawQuery = c.req
      .param('query')
      .replace(/\.png$/i, '')
      .trim();
    const token = await coingecko.resolveMemecoinTarget(rawQuery);
    const mood = generateMemecoinAutoMood(token);
    const resolved = await resolveStickerSources(mood.spec.sources, coingecko, imageProxy, {
      inlineImages: true,
    });
    const png = await renderOgCardPng(mood.spec, resolved);
    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=180, s-maxage=600, stale-while-revalidate=3600',
      },
    });
  });

  router.get('/og/flip', async (c) => {
    const a = (c.req.query('a') ?? 'pepe').trim();
    const b = (c.req.query('b') ?? 'dogwifcoin').trim();
    const [left, right] = await Promise.all([
      coingecko.resolveMemecoinTarget(a),
      coingecko.resolveMemecoinTarget(b),
    ]);
    const battle = generateMemecoinFlipBattle(left, right);
    const resolved = await resolveStickerSources(battle.spec.sources, coingecko, imageProxy, {
      inlineImages: true,
    });
    const png = await renderOgCardPng(battle.spec, resolved);
    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=180, s-maxage=600, stale-while-revalidate=3600',
      },
    });
  });

  return router;
}

/**
 * Root-mounted lightweight HTML card routes (`/m/:id`, `/nft/:nftId`, `/vs/:left/:right`)
 * so social crawlers unfurl live 1200x630 sticker cards while humans land directly in SlapFace.
 */
export function createShareLandingRoutes(store: ShareStore) {
  const router = new Hono();

  router.get('/m/:id', async (c) => {
    const id = c.req.param('id').trim();
    const origin = getPublicOrigin(c.req.url);

    if (!isValidShareId(id)) {
      return c.redirect('/', 302);
    }

    const record = await store.get(id);
    if (!record) {
      const html = buildShareHtmlPage({
        title: 'SlapFace — Live NFT & Crypto Sticker Studio',
        description: 'Cook custom NFT & crypto meme stickers powered by live CoinGecko data.',
        canonicalUrl: origin,
        ogImageUrl: `${origin}/og-card.png`,
        redirectTarget: '/',
      });
      c.header('Cache-Control', 'public, s-maxage=60');
      return c.html(html);
    }

    const html = buildShareHtmlPage({
      title: record.spec.title || 'SlapFace Meme',
      description: 'Swap in your favorite NFT or coin and remix this live CoinGecko sticker!',
      canonicalUrl: `${origin}/m/${record.id}`,
      ogImageUrl: `${origin}/api/v1/shares/${record.id}/og.png`,
      redirectTarget: `/?m=${encodeURIComponent(record.id)}`,
    });
    c.header('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return c.html(html);
  });

  router.get('/nft/:nftId', (c) => {
    const nftId = c.req.param('nftId').trim();
    const origin = getPublicOrigin(c.req.url);
    const label = nftId.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
    const html = buildShareHtmlPage({
      title: `${label} Live Meme Sticker`,
      description: `Live ${label} floor price & Auto-Mood NFT sticker powered by CoinGecko.`,
      canonicalUrl: `${origin}/nft/${encodeURIComponent(nftId)}`,
      ogImageUrl: `${origin}/api/v1/og/nft/${encodeURIComponent(nftId)}.png`,
      redirectTarget: `/?nft=${encodeURIComponent(nftId)}`,
    });
    c.header('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return c.html(html);
  });

  router.get('/vs/:left/:right', (c) => {
    const left = c.req.param('left').trim();
    const right = c.req.param('right').trim();
    const origin = getPublicOrigin(c.req.url);
    const leftName = left.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
    const rightName = right.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
    const html = buildShareHtmlPage({
      title: `${leftName} vs ${rightName} — Floor Battle`,
      description: 'Live CoinGecko NFT Floor Battle sticker — tap to counter-meme!',
      canonicalUrl: `${origin}/vs/${encodeURIComponent(left)}/${encodeURIComponent(right)}`,
      ogImageUrl: `${origin}/api/v1/og/vs?a=${encodeURIComponent(left)}&b=${encodeURIComponent(right)}`,
      redirectTarget: `/?vs=${encodeURIComponent(`${left},${right}`)}`,
    });
    c.header('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return c.html(html);
  });

  router.get('/coin/:query', (c) => {
    const query = c.req.param('query').trim();
    const origin = getPublicOrigin(c.req.url);
    const display =
      query.length > 18 ? `${query.slice(0, 8)}…${query.slice(-4)}` : `$${query.toUpperCase()}`;
    const html = buildShareHtmlPage({
      title: `${display} Live Raid Sticker`,
      description: `Live ${display} market cap, chart & 6-sticker raid pack powered by CoinGecko.`,
      canonicalUrl: `${origin}/coin/${encodeURIComponent(query)}`,
      ogImageUrl: `${origin}/api/v1/og/coin/${encodeURIComponent(query)}.png`,
      redirectTarget: `/?coin=${encodeURIComponent(query)}`,
    });
    c.header('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return c.html(html);
  });

  router.get('/flip/:left/:right', (c) => {
    const left = c.req.param('left').trim();
    const right = c.req.param('right').trim();
    const origin = getPublicOrigin(c.req.url);
    const leftLabel = left.length > 14 ? `${left.slice(0, 6)}…` : `$${left.toUpperCase()}`;
    const rightLabel = right.length > 14 ? `${right.slice(0, 6)}…` : `$${right.toUpperCase()}`;
    const html = buildShareHtmlPage({
      title: `${leftLabel} vs ${rightLabel} — Memecoin Flippening`,
      description: 'Live CoinGecko Market Cap Flippening battle sticker — tap to counter-raid!',
      canonicalUrl: `${origin}/flip/${encodeURIComponent(left)}/${encodeURIComponent(right)}`,
      ogImageUrl: `${origin}/api/v1/og/flip?a=${encodeURIComponent(left)}&b=${encodeURIComponent(right)}`,
      redirectTarget: `/?flip=${encodeURIComponent(`${left},${right}`)}`,
    });
    c.header('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return c.html(html);
  });

  return router;
}

export { ShareStoreError };
