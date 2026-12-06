/** Sticker studio: compose custom stickers, render any spec, and browse the style catalog. */
import { z } from 'zod';
import {
  DOODLE_KINDS,
  buildQuickStickerSpec,
  paletteIdSchema,
  stickerAnimationSchema,
  stickerFinishSchema,
  stickerShapeSchema,
} from '../../shared/sticker/index.js';
import type { BinaryPayload, QuickStickerParams, SlapFaceClient } from '../api/index.js';
import type { ToolModule } from '../context.js';
import {
  errorResult,
  image,
  json,
  previewSizeOf,
  safely,
  saveOutput,
  stickerResult,
  text,
  withLocalFields,
} from './results.js';
import { formatField, includeSpecField, previewField, saveToField, sizeField } from './schemas.js';
import { resolveStickerRef, stickerRefSchema } from './sticker-refs.js';

export const COMPOSE_BLOCKS = [
  'image',
  'identity',
  'price',
  'nft-price',
  'delta',
  'sparkline',
  'stats',
  'trending',
  'caption',
] as const;

/** Largest render we inline as base64 in a tool result; bigger outputs should use save_to/share. */
const MAX_INLINE_BYTES = 1_500_000;

const composeShape = {
  coin: z.string().max(100).optional().describe('CoinGecko coin id (bitcoin, pepe, dogwifcoin…).'),
  nft: z.string().max(120).optional().describe('CoinGecko NFT collection id (pudgy-penguins…).'),
  trending: z.enum(['coins', 'nfts']).optional().describe('Add a live trending strip.'),
  global: z.boolean().optional().describe('Use global market stats (total mcap, BTC dominance).'),
  blocks: z
    .array(z.enum(COMPOSE_BLOCKS))
    .max(8)
    .optional()
    .describe('Which data blocks to stack, in order. Defaults depend on the source.'),
  shape: stickerShapeSchema
    .optional()
    .describe('Die-cut silhouette. freeform = scattered collage.'),
  finish: stickerFinishSchema.optional(),
  animation: stickerAnimationSchema.optional().describe('Loop used by gif/awebp exports.'),
  palette: paletteIdSchema.optional(),
  border_width: z.number().int().min(0).max(22).optional(),
  caption: z.string().min(1).max(60).optional(),
  stamp: z.string().min(1).max(24).optional().describe('Rubber-stamp text, e.g. "WAGMI".'),
  doodles: z
    .array(z.enum(DOODLE_KINDS))
    .max(3)
    .optional()
    .describe(
      'Up to 3 doodle props. They are large and playful on shape "freeform", tiny on card shapes.',
    ),
  title: z.string().min(1).max(80).optional(),
  vs_currency: z.string().min(2).max(10).optional().describe('Quote currency (default usd).'),
};

type ComposeArgs = {
  [K in keyof typeof composeShape]?: z.infer<(typeof composeShape)[K]>;
};

export function toQuickParams(args: ComposeArgs): QuickStickerParams {
  return {
    coin: args.coin,
    nft: args.nft,
    trending: args.trending,
    global: args.global || undefined,
    blocks: args.blocks?.join(','),
    shape: args.shape,
    finish: args.finish,
    animation: args.animation,
    palette: args.palette,
    border_width: args.border_width,
    caption: args.caption,
    stamp: args.stamp,
    doodle: args.doodles?.join(','),
    title: args.title,
    vs_currency: args.vs_currency,
  };
}

function renderedContent(payload: BinaryPayload, format: string, title: string) {
  if (format === 'svg') {
    return {
      type: 'resource' as const,
      resource: {
        uri: `slapface://renders/${encodeURIComponent(title)}.svg`,
        mimeType: 'image/svg+xml',
        text: new TextDecoder().decode(payload.bytes),
      },
    };
  }
  if (payload.bytes.byteLength > MAX_INLINE_BYTES) {
    return text(
      `(${format} is ${(payload.bytes.byteLength / 1e6).toFixed(1)} MB — too large to inline; use save_to, a smaller size, or share_sticker)`,
    );
  }
  return image(payload.bytes, payload.contentType);
}

export const registerStudioTools: ToolModule = (server, ctx) => {
  const { client } = ctx;
  const { links } = client;

  server.registerTool(
    'compose_sticker',
    {
      title: 'Compose a custom sticker',
      description:
        'Build a custom data sticker from any coin and/or NFT collection: pick shape, finish (holo, gloss…), palette, data blocks, caption, stamp, doodles and animation. Use shape "freeform" for meme-style collages with big doodles and captions. Returns live render URLs that always show current prices.',
      inputSchema: withLocalFields(
        ctx,
        {
          ...composeShape,
          format: formatField,
          size: sizeField,
          preview: previewField,
          include_spec: includeSpecField,
          save_to: saveToField,
        },
        ['save_to'],
      ),
      annotations: { readOnlyHint: !ctx.files, openWorldHint: true },
    },
    safely(async ({ format, size, preview, include_spec, save_to, ...design }) => {
      const params = toQuickParams(design);
      const spec = buildQuickStickerSpec({
        ...params,
        vsCurrency: params.vs_currency,
        borderWidth: params.border_width,
      });
      return stickerResult(
        ctx,
        {
          headline: `🎨 ${spec.title} — ${spec.shell.shape} · ${spec.shell.finish} · ${spec.layers.length} layers`,
          data: { title: spec.title, sources: spec.sources.map((s) => s.sourceId) },
          format,
          size,
          formats: links.quickFormats(params, { size }),
          previewUrl: links.quick(params, 'png', { size: previewSizeOf(ctx) }),
          spec: include_spec ? spec : undefined,
        },
        { preview, saveTo: save_to },
      );
    }),
  );

  server.registerTool(
    'render_sticker',
    {
      title: 'Render a sticker spec',
      description:
        'Render a StickerSpec (or a live sticker reference) to png/gif/webp/awebp/svg and return the image itself. Use it after editing a spec from include_spec, a recipe, or slapface://guide.',
      inputSchema: withLocalFields(
        ctx,
        {
          spec: z
            .record(z.unknown())
            .optional()
            .describe('A full StickerSpec object. Provide either spec or sticker.'),
          sticker: stickerRefSchema.optional(),
          format: formatField,
          size: sizeField,
          save_to: saveToField,
        },
        ['save_to'],
      ),
      annotations: { readOnlyHint: !ctx.files, openWorldHint: true },
    },
    safely(async ({ spec, sticker, format, size, save_to }) => {
      if (!spec === !sticker) {
        return errorResult(new Error('Provide exactly one of `spec` or `sticker`.'));
      }
      const resolved = sticker ? await resolveStickerRef(client, sticker) : undefined;
      const finalSpec = resolved?.spec ?? spec!;
      const title = resolved?.title ?? String(finalSpec.title ?? 'sticker');
      const payload = await client.render(finalSpec, { format, size });
      const savedTo = await saveOutput(ctx, save_to, async () => payload.bytes);
      return {
        content: [
          json({
            title,
            format,
            size,
            contentType: payload.contentType,
            bytes: payload.bytes.byteLength,
            ...(resolved?.pageUrl ? { sharePage: resolved.pageUrl } : {}),
            ...(savedTo ? { savedTo } : {}),
          }),
          renderedContent(payload, format, title),
        ],
      };
    }),
  );

  server.registerTool(
    'get_sticker_catalog',
    {
      title: 'Sticker style catalog',
      description:
        'Every shape, finish, palette, animation, doodle, data block and starter recipe SlapFace supports, plus hot matchups. Read this before composing custom stickers.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    safely(async () => ({ content: [json(await loadCatalog(ctx.client))] })),
  );
};

/** Compact catalog (no full recipe specs) shared by the tool and the `slapface://catalog` resource. */
export async function loadCatalog(client: SlapFaceClient) {
  const p = await client.presets();
  return {
    formats: ['png', 'gif', 'webp', 'awebp', 'svg'],
    shapes: p.shapes,
    finishes: p.finishes,
    animations: p.animations,
    palettes: p.palettes.map((x) => ({ id: x.id, name: x.name })),
    doodles: p.doodles.map((d) => ({ kind: d.kind, label: d.label, category: d.category })),
    blocks: COMPOSE_BLOCKS,
    statMetrics: p.statMetrics,
    layerTypes: p.layerTypes,
    recipes: p.recipes.map((r) => ({
      id: r.id,
      name: r.name,
      tagline: r.tagline,
      category: r.category,
    })),
    hotMemecoinMatchups: p.hotMemecoinMatchups,
    hotNftMatchups: p.hotVsMatchups,
  };
}
