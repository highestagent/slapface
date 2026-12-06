/** Memecoin raid kit: live raid stickers, flippening battles, mcap milestones, and raid packs. */
import { z } from 'zod';
import { memecoinSlug } from '../api/index.js';
import type { ToolModule } from '../context.js';
import { decodeImageDataUri, toMascotDataUri } from '../mascot.js';
import { summarizeMemecoin } from './discovery.js';
import {
  json,
  pct,
  previewSizeOf,
  safely,
  saveOutput,
  specPreview,
  stickerResult,
  text,
  withLocalFields,
} from './results.js';
import {
  formatField,
  includeSpecField,
  memecoinQueryField,
  packFormatField,
  previewField,
  saveToField,
  sizeField,
} from './schemas.js';

const GENERATOR = { readOnlyHint: true, openWorldHint: true } as const;

const LOCAL_ONLY = ['save_to'] as const;
const PACK_LOCAL_ONLY = ['save_to', 'mascot_path'] as const;

export const registerMemecoinTools: ToolModule = (server, ctx) => {
  const { client } = ctx;
  const { links } = client;
  const annotations = { ...GENERATOR, readOnlyHint: !ctx.files };

  server.registerTool(
    'make_raid_sticker',
    {
      title: 'Memecoin raid sticker',
      description:
        'Live memecoin raid sticker for any ticker or contract address. Its mood (MEGA PUMP → REKT), caption and doodles react to the real 24h move. Returns live render URLs for png/gif/webp/awebp/svg, a share page with an OG card, and a preview.',
      inputSchema: withLocalFields(
        ctx,
        {
          token: memecoinQueryField,
          format: formatField,
          size: sizeField,
          preview: previewField,
          include_spec: includeSpecField,
          save_to: saveToField,
        },
        LOCAL_ONLY,
      ),
      annotations,
    },
    safely(async ({ token, format, size, preview, include_spec, save_to }) => {
      const res = await client.raidSticker(token);
      const coin = summarizeMemecoin(res.token);
      return stickerResult(
        ctx,
        {
          headline: `${res.mood.emoji} ${coin.ticker} — ${res.mood.label} (${pct(res.change24h)} 24h)`,
          data: {
            token: coin,
            mood: { tier: res.mood.tier, label: res.mood.label, headline: res.mood.headline },
            milestone: res.milestone,
          },
          format,
          size,
          formats: links.raidFormats(coin.slug, { size }),
          previewUrl: links.raid(coin.slug, 'png', { size: previewSizeOf(ctx) }),
          pageUrl: links.coinPage(coin.slug),
          spec: include_spec ? res.spec : undefined,
        },
        { preview, saveTo: save_to },
      );
    }),
  );

  server.registerTool(
    'make_flip_battle',
    {
      title: 'Flippening VS battle',
      description:
        'Head-to-head memecoin battle sticker (e.g. PEPE vs WIF): live 24h winner, market-cap gap, and the multiple the underdog needs to flip the leader.',
      inputSchema: withLocalFields(
        ctx,
        {
          a: memecoinQueryField,
          b: memecoinQueryField,
          format: formatField,
          size: sizeField,
          preview: previewField,
          include_spec: includeSpecField,
          save_to: saveToField,
        },
        LOCAL_ONLY,
      ),
      annotations,
    },
    safely(async ({ a, b, format, size, preview, include_spec, save_to }) => {
      const res = await client.flipBattle(a, b);
      const left = summarizeMemecoin(res.leftToken);
      const right = summarizeMemecoin(res.rightToken);
      return stickerResult(
        ctx,
        {
          headline: `⚔️ ${left.ticker} vs ${right.ticker} — ${res.headline} · ${res.flipLabel}`,
          data: {
            winner: res.winner,
            headline: res.headline,
            flipLabel: res.flipLabel,
            flipMultiple: res.flipMultiple,
            margin24h: res.margin24h,
            left,
            right,
          },
          format,
          size,
          formats: links.flipFormats(left.slug, right.slug, { size }),
          previewUrl: links.flip(left.slug, right.slug, 'png', { size: previewSizeOf(ctx) }),
          pageUrl: links.flipPage(left.slug, right.slug),
          spec: include_spec ? res.spec : undefined,
        },
        { preview, saveTo: save_to },
      );
    }),
  );

  server.registerTool(
    'make_mcap_milestone',
    {
      title: 'Market-cap milestone sticker',
      description:
        'Progress-bar sticker toward the next market-cap milestone ($100M, $1B, …) or a custom target, with the multiple still needed.',
      inputSchema: withLocalFields(
        ctx,
        {
          token: memecoinQueryField,
          target_usd: z
            .number()
            .positive()
            .optional()
            .describe('Custom market-cap target in USD (default: next tier above current mcap).'),
          format: formatField,
          size: sizeField,
          preview: previewField,
          include_spec: includeSpecField,
          save_to: saveToField,
        },
        LOCAL_ONLY,
      ),
      annotations,
    },
    safely(async ({ token, target_usd, format, size, preview, include_spec, save_to }) => {
      const res = await client.mcapMilestone(token, target_usd);
      const coin = summarizeMemecoin(res.token);
      const m = res.milestone;
      return stickerResult(
        ctx,
        {
          headline: `🎯 ${coin.ticker} → ${m.targetLabel} (${m.progressPct}% there${m.multipleToTarget ? `, ${m.multipleToTarget.toFixed(2)}x to go` : ''})`,
          data: { token: coin, milestone: m },
          format,
          size,
          formats: links.mcapFormats(coin.slug, { size, target: target_usd }),
          previewUrl: links.mcap(coin.slug, 'png', {
            size: previewSizeOf(ctx),
            target: target_usd,
          }),
          pageUrl: links.coinPage(coin.slug),
          spec: include_spec ? res.spec : undefined,
        },
        { preview, saveTo: save_to },
      );
    }),
  );

  server.registerTool(
    'make_raid_pack',
    {
      title: 'Memecoin raid sticker pack',
      description:
        'Six-sticker raid pack for a memecoin (Telegram-ready 512px WebP zip). Optionally swap in a custom mascot image; mascots are auto-shrunk to fit.',
      inputSchema: withLocalFields(
        ctx,
        {
          token: memecoinQueryField,
          mascot_image: z
            .string()
            .optional()
            .describe(
              'Custom mascot as a base64 data URI (png/jpeg/webp/gif). Replaces the coin logo.',
            ),
          mascot_path: z
            .string()
            .optional()
            .describe('Local path to a mascot image file (png/jpeg/webp/gif).'),
          pack_format: packFormatField,
          size: sizeField,
          preview: previewField,
          include_spec: includeSpecField.describe('Return all six StickerSpecs.'),
          save_to: saveToField.describe('Local path to write the .zip pack to.'),
        },
        PACK_LOCAL_ONLY,
      ),
      annotations,
    },
    safely(
      async ({
        token,
        mascot_image,
        mascot_path,
        pack_format,
        size,
        preview,
        include_spec,
        save_to,
      }) => {
        let mascot: string | undefined;
        if (mascot_image) mascot = await toMascotDataUri(decodeImageDataUri(mascot_image));
        else if (mascot_path && ctx.files)
          mascot = await toMascotDataUri(await ctx.files.read(mascot_path));

        const res = await client.raidPack(token, mascot);
        const coin = summarizeMemecoin(res.token);
        const slug = memecoinSlug(res.token);
        const zipName = `${coin.ticker.replace(/\W/g, '').toLowerCase() || 'meme'}-raid-pack`;

        // Without a mascot the pack is GET-able by URL; with one it must be zipped from the specs.
        const zipUrl = mascot ? undefined : links.raidPackZip(slug, pack_format, { size });
        const loadZip = async () =>
          zipUrl
            ? (await client.download(zipUrl)).bytes
            : (await client.packZip(res.stickers, { name: zipName, format: pack_format, size }))
                .bytes;

        const zipBytes = mascot && !save_to ? await loadZip() : undefined;
        const [savedTo, previewImage] = await Promise.all([
          saveOutput(ctx, save_to, async () => zipBytes ?? loadZip()),
          preview ? specPreview(ctx, res.stickers[0]) : undefined,
        ]);

        const content = [
          text(
            `🚀 ${coin.ticker} raid pack — ${res.count} stickers${mascot ? ' with your custom mascot' : ''}`,
          ),
          json({
            token: coin,
            count: res.count,
            stickers: res.stickers.map((s) => s.title),
            ...(zipUrl ? { zipUrl } : {}),
            ...(savedTo ? { savedTo } : {}),
            sharePage: links.coinPage(slug),
            ...(include_spec ? { specs: res.stickers } : {}),
          }),
          ...(previewImage ? [previewImage] : []),
        ];
        if (zipBytes) {
          content.push({
            type: 'resource',
            resource: {
              uri: `slapface://packs/${zipName}.zip`,
              mimeType: 'application/zip',
              blob: Buffer.from(zipBytes).toString('base64'),
            },
          });
        }
        return { content };
      },
    ),
  );
};
