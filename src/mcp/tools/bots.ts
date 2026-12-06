/** SlapFace Telegram/Discord bots: dry-run commands and get install links. */
import { z } from 'zod';
import type { ToolModule } from '../context.js';
import { image, json, previewSizeOf, safely, text } from './results.js';

export const registerBotTools: ToolModule = (server, ctx) => {
  const { client } = ctx;
  const { links } = client;

  server.registerTool(
    'try_bot_command',
    {
      title: 'Try a bot command',
      description:
        'Run a SlapFace Telegram/Discord bot command exactly as the bot would answer it, without a bot token: /raid <ticker|CA> [gif], /flip <a> <b> [gif], /mcap <ticker|CA> [gif], /raidpack <ticker|CA>, /meme <nft> [gif], /vs <nftA> <nftB>, /pack <nft>.',
      inputSchema: {
        command: z.string().min(1).max(160).describe('e.g. "/raid pepe gif" or "/vs pudgy bayc".'),
        preview: z.boolean().default(true),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    safely(async ({ command, preview }) => {
      const res = await client.simulateBotCommand(command);
      const imageUrl = res.imageUrl ? links.absolute(res.imageUrl) : undefined;
      let previewContent;
      if (preview && imageUrl && ctx.previewSize > 0) {
        const url = new URL(imageUrl);
        url.searchParams.set('format', 'png');
        url.searchParams.set('size', String(previewSizeOf(ctx)));
        previewContent = await client
          .download(url.toString())
          .then((p) => image(p.bytes, p.contentType))
          .catch(() => undefined);
      }
      return {
        content: [
          text(`${res.title}\n${res.summary}`),
          json({
            kind: res.kind,
            ...(imageUrl ? { imageUrl } : {}),
            ...(res.downloadUrl ? { downloadUrl: links.absolute(res.downloadUrl) } : {}),
            ...(res.remixUrl ? { remixUrl: res.remixUrl } : {}),
          }),
          ...(previewContent ? [previewContent] : []),
        ],
      };
    }),
  );

  server.registerTool(
    'get_bot_links',
    {
      title: 'Bot install links',
      description:
        'Links to add the SlapFace bot to a Telegram group or Discord server, plus every supported command.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    safely(async () => {
      const status = await client.botStatus();
      return {
        content: [
          json({
            telegram: {
              botUrl: status.telegram.botUrl,
              addToGroupUrl: status.telegram.addToGroupUrl,
              commands: status.telegram.commands,
            },
            discord: {
              inviteUrl: status.discord.inviteUrl,
              commands: status.discord.commands.map((c) => ({
                command: `/${c.name}${(c.options ?? []).map((o) => (o.required ? ` <${o.name}>` : ` [${o.name}]`)).join('')}`,
                description: c.description,
              })),
            },
          }),
        ],
      };
    }),
  );
};
