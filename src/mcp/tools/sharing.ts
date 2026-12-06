/** Short share links (`/m/:id`) with 1200×630 OG cards — the remix-ready way to post a sticker. */
import { z } from 'zod';
import type { ToolModule } from '../context.js';
import { errorResult, image, json, safely, text } from './results.js';
import { resolveStickerRef, stickerRefSchema } from './sticker-refs.js';

export const registerSharingTools: ToolModule = (server, ctx) => {
  const { client } = ctx;

  server.registerTool(
    'share_sticker',
    {
      title: 'Create a share link',
      description:
        'Publish a sticker as a short link (https://…/m/<id>) that unfurls with a 1200×630 card on X, Telegram and Discord and opens in the SlapFace studio for remixing. Links expire after 14 days; identical stickers reuse the same link.',
      inputSchema: {
        sticker: stickerRefSchema.optional(),
        spec: z
          .record(z.unknown())
          .optional()
          .describe('A full StickerSpec to share instead of a sticker reference.'),
        preview: z
          .boolean()
          .default(false)
          .describe('Attach the 1200×630 OG card image that the link unfurls with.'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    safely(async ({ sticker, spec, preview }) => {
      if (!spec === !sticker) {
        return errorResult(new Error('Provide exactly one of `sticker` or `spec`.'));
      }
      const resolved = sticker ? await resolveStickerRef(client, sticker) : undefined;
      const share = await client.share(resolved?.spec ?? spec!);
      const card = preview
        ? await client
            .download(share.ogImageUrl)
            .then((p) => image(p.bytes, p.contentType))
            .catch(() => undefined)
        : undefined;
      return {
        content: [
          text(`🔗 ${share.url}`),
          json({
            url: share.url,
            ogImageUrl: share.ogImageUrl,
            expiresAt: share.expiresAt,
            ttlDays: share.ttlDays,
            ...(resolved?.pageUrl ? { livePage: resolved.pageUrl } : {}),
          }),
          ...(card ? [card] : []),
        ],
      };
    }),
  );
};
