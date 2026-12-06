import { Hono } from 'hono';
import { z } from 'zod';
import {
  ANIMATION_PRESETS,
  DOODLE_CATALOG,
  HOT_VS_MATCHUPS,
  STARTER_RECIPES,
  STICKER_PALETTES,
  buildQuickStickerSpec,
  dataSourceSpecSchema,
  exportFormatSchema,
  generateAutoMoodSticker,
  generateFloorBattleSticker,
  generateNftMemePack,
  packExportRequestSchema,
  renderRequestSchema,
  renderStickerSvg,
  statMetricSchema,
  stickerAnimationSchema,
  stickerFinishSchema,
  stickerShapeSchema,
} from '../../shared/sticker/index.js';
import type { CoinGeckoClient } from '../services/coingecko.js';
import type { ImageProxyService } from '../services/image-proxy.js';
import {
  buildStickerPackZip,
  renderStickerOutput,
  slugifyFilename,
} from '../services/rasterizer.js';
import { resolveStickerSources } from '../services/source-resolver.js';

const resolveSourcesBodySchema = z.object({
  sources: z.array(dataSourceSpecSchema).max(10),
});

export function createStickerRoutes(coingecko: CoinGeckoClient, imageProxy: ImageProxyService) {
  const router = new Hono();

  router.get('/stickers/presets', (c) => {
    return c.json({
      recipes: STARTER_RECIPES,
      shapes: stickerShapeSchema.options,
      finishes: stickerFinishSchema.options,
      animations: ANIMATION_PRESETS,
      animationIds: stickerAnimationSchema.options,
      hotVsMatchups: HOT_VS_MATCHUPS,
      palettes: Object.values(STICKER_PALETTES),
      doodles: DOODLE_CATALOG,
      statMetrics: statMetricSchema.options,
      layerTypes: [
        'asset-image',
        'identity',
        'price',
        'delta',
        'sparkline',
        'stats',
        'trending-strip',
        'caption',
        'stamp',
        'doodle',
      ],
    });
  });

  router.post('/stickers/resolve', async (c) => {
    const body = await c.req.json();
    const parsed = resolveSourcesBodySchema.parse(body);
    const resolved = await resolveStickerSources(parsed.sources, coingecko, imageProxy, {
      inlineImages: false,
    });
    return c.json({ sources: resolved });
  });

  router.get('/stickers/quick', async (c) => {
    const formatRaw = c.req.query('format') ?? 'png';
    const format = exportFormatSchema.parse(formatRaw.toLowerCase());
    const sizeParam = Number(c.req.query('size') ?? 512);
    const size = Number.isFinite(sizeParam)
      ? Math.min(1024, Math.max(128, Math.round(sizeParam)))
      : 512;
    const borderParam = c.req.query('border_width');
    const trendingParam = c.req.query('trending');
    const download = c.req.query('download') === 'true' || c.req.query('download') === '1';

    const spec = buildQuickStickerSpec({
      coin: c.req.query('coin') || undefined,
      nft: c.req.query('nft') || undefined,
      trending: trendingParam === 'coins' || trendingParam === 'nfts' ? trendingParam : undefined,
      global: c.req.query('global') === 'true' || c.req.query('global') === '1',
      vsCurrency: c.req.query('vs_currency') || undefined,
      blocks: c.req.query('blocks') || undefined,
      shape: c.req.query('shape') || undefined,
      finish: c.req.query('finish') || undefined,
      animation: c.req.query('animation') || undefined,
      palette: c.req.query('palette') || undefined,
      borderWidth: borderParam !== undefined ? Number(borderParam) : undefined,
      caption: c.req.query('caption') || undefined,
      stamp: c.req.query('stamp') || undefined,
      doodle: c.req.query('doodle') || undefined,
      title: c.req.query('title') || undefined,
    });

    const resolved = await resolveStickerSources(spec.sources, coingecko, imageProxy, {
      inlineImages: true,
    });
    const rendered = await renderStickerOutput(spec, resolved, format, {
      size,
      includeGuides: false,
    });
    const filename = `${slugifyFilename(spec.title)}.${rendered.extension}`;

    const headers: Record<string, string> = {
      'Content-Type': rendered.contentType,
      'Cache-Control': 'public, max-age=60, s-maxage=90, stale-while-revalidate=180',
      'X-Sticker-Format': rendered.extension,
      'X-Sticker-Dimensions': `${size}x${size}`,
      'X-Data-Sources': spec.sources.map((s) => s.sourceId).join(','),
    };

    if (download) {
      headers['Content-Disposition'] = `attachment; filename="${filename}"`;
    }

    return new Response(new Uint8Array(rendered.buffer), { status: 200, headers });
  });

  router.post('/stickers/render', async (c) => {
    const body = await c.req.json();
    const parsed = renderRequestSchema.parse(body);

    const resolved = await resolveStickerSources(parsed.spec.sources, coingecko, imageProxy, {
      inlineImages: true,
    });
    const rendered = await renderStickerOutput(parsed.spec, resolved, parsed.format, {
      size: parsed.size,
      includeGuides: parsed.includeGuides,
    });
    const filename = `${slugifyFilename(parsed.spec.title)}.${rendered.extension}`;

    return new Response(new Uint8Array(rendered.buffer), {
      status: 200,
      headers: {
        'Content-Type': rendered.contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-Sticker-Format': rendered.extension,
        'X-Sticker-Dimensions': `${parsed.size}x${parsed.size}`,
        'X-Data-Sources': parsed.spec.sources.map((s) => s.sourceId).join(','),
      },
    });
  });

  router.get('/stickers/meme-pack/:nftId', async (c) => {
    const nftId = c.req.param('nftId').trim().toLowerCase();
    const download = c.req.query('download');
    const formatRaw = (c.req.query('format') ?? 'webp').toLowerCase();
    const sizeParam = Number(c.req.query('size') ?? 512);
    const size = Number.isFinite(sizeParam)
      ? Math.min(1024, Math.max(128, Math.round(sizeParam)))
      : 512;

    const nft = await coingecko.getNftById(nftId);
    const stickers = generateNftMemePack(nft.id, nft.name);

    if (download === 'zip') {
      const packFmt =
        formatRaw === 'png' || formatRaw === 'svg' || formatRaw === 'all' ? formatRaw : 'webp';
      const resolved = await resolveStickerSources(
        [{ sourceId: `nft:${nft.id}`, kind: 'nft', id: nft.id }],
        coingecko,
        imageProxy,
        { inlineImages: true },
      );
      const renderedItems = stickers.map((spec) => ({
        spec,
        svg: renderStickerSvg(spec, resolved, { size, includeGuides: false }),
      }));
      const zipBuffer = await buildStickerPackZip({
        name: `${nft.id}-meme-pack`,
        format: packFmt,
        size,
        items: renderedItems,
      });
      return new Response(new Uint8Array(zipBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${slugifyFilename(nft.id)}-meme-pack.zip"`,
          'X-Pack-Count': String(stickers.length),
        },
      });
    }

    return c.json({
      nft,
      count: stickers.length,
      stickers,
    });
  });

  router.get('/stickers/auto-mood/:nftId', async (c) => {
    const nftId = c.req.param('nftId').trim().toLowerCase();
    const formatQuery = c.req.query('format');
    const sizeParam = Number(c.req.query('size') ?? 512);
    const size = Number.isFinite(sizeParam)
      ? Math.min(1024, Math.max(128, Math.round(sizeParam)))
      : 512;

    const nft = await coingecko.getNftById(nftId);
    const result = generateAutoMoodSticker(nft);

    if (formatQuery) {
      const format = exportFormatSchema.parse(formatQuery.toLowerCase());
      const resolved = await resolveStickerSources(result.spec.sources, coingecko, imageProxy, {
        inlineImages: true,
      });
      const rendered = await renderStickerOutput(result.spec, resolved, format, {
        size,
        includeGuides: false,
      });
      const filename = `${slugifyFilename(result.spec.title)}.${rendered.extension}`;
      return new Response(new Uint8Array(rendered.buffer), {
        status: 200,
        headers: {
          'Content-Type': rendered.contentType,
          'Content-Disposition': `inline; filename="${filename}"`,
          'Cache-Control': 'public, max-age=60, s-maxage=90, stale-while-revalidate=180',
          'X-Market-Mood': result.mood.tier,
          'X-Sticker-Format': rendered.extension,
        },
      });
    }

    return c.json(result);
  });

  router.get('/stickers/vs', async (c) => {
    const leftId = (c.req.query('a') ?? c.req.query('left') ?? 'pudgy-penguins')
      .trim()
      .toLowerCase();
    const rightId = (c.req.query('b') ?? c.req.query('right') ?? 'bored-ape-yacht-club')
      .trim()
      .toLowerCase();
    const formatQuery = c.req.query('format');
    const sizeParam = Number(c.req.query('size') ?? 512);
    const size = Number.isFinite(sizeParam)
      ? Math.min(1024, Math.max(128, Math.round(sizeParam)))
      : 512;

    const [leftNft, rightNft] = await Promise.all([
      coingecko.getNftById(leftId),
      coingecko.getNftById(rightId),
    ]);
    const battle = generateFloorBattleSticker(leftNft, rightNft);

    if (formatQuery) {
      const format = exportFormatSchema.parse(formatQuery.toLowerCase());
      const resolved = await resolveStickerSources(battle.spec.sources, coingecko, imageProxy, {
        inlineImages: true,
      });
      const rendered = await renderStickerOutput(battle.spec, resolved, format, {
        size,
        includeGuides: false,
      });
      const filename = `${slugifyFilename(battle.spec.title)}.${rendered.extension}`;
      return new Response(new Uint8Array(rendered.buffer), {
        status: 200,
        headers: {
          'Content-Type': rendered.contentType,
          'Content-Disposition': `inline; filename="${filename}"`,
          'Cache-Control': 'public, max-age=60, s-maxage=90, stale-while-revalidate=180',
          'X-Battle-Winner': battle.winner,
          'X-Sticker-Format': rendered.extension,
        },
      });
    }

    return c.json(battle);
  });

  router.post('/stickers/pack', async (c) => {
    const body = await c.req.json();
    const parsed = packExportRequestSchema.parse(body);

    const renderedItems = await Promise.all(
      parsed.stickers.map(async (spec) => {
        const resolved = await resolveStickerSources(spec.sources, coingecko, imageProxy, {
          inlineImages: true,
        });
        const svg = renderStickerSvg(spec, resolved, { size: parsed.size, includeGuides: false });
        return { spec, svg };
      }),
    );

    const zipBuffer = await buildStickerPackZip({
      name: parsed.name,
      format: parsed.format,
      size: parsed.size,
      items: renderedItems,
    });

    const filename = `${slugifyFilename(parsed.name)}.zip`;

    return new Response(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-Pack-Count': String(parsed.stickers.length),
      },
    });
  });

  return router;
}
