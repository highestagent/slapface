import { Hono } from 'hono';
import { z } from 'zod';
import {
  formatCompactCurrency,
  formatSignedPercent,
  generateAutoMoodSticker,
  generateFloorBattleSticker,
  generateMcapMilestoneSticker,
  generateMemecoinAutoMood,
  generateMemecoinFlipBattle,
  generateMemecoinRaidPack,
  generateNftMemePack,
  getMemecoinDelta,
  getMemecoinMcap,
  getMemecoinSourceSpec,
  getMemecoinTicker,
  stickerSpecSchema,
  type MemecoinTarget,
  type ResolvedNftData,
} from '../../shared/sticker/index.js';
import { CoinGeckoApiError, type CoinGeckoClient } from '../services/coingecko.js';
import {
  DISCORD_SLASH_COMMANDS,
  buildDiscordEmbedResponse,
  verifyDiscordSignature,
} from '../services/discord.js';
import type { ImageProxyService } from '../services/image-proxy.js';
import { renderStickerOutput } from '../services/rasterizer.js';
import { resolveStickerSources } from '../services/source-resolver.js';
import { TelegramBotService, parseTelegramCommand } from '../services/telegram.js';

const NFT_ALIASES: Record<string, string> = {
  pudgy: 'pudgy-penguins',
  ppg: 'pudgy-penguins',
  bayc: 'bored-ape-yacht-club',
  mayc: 'mutant-ape-yacht-club',
  punks: 'cryptopunks',
  punk: 'cryptopunks',
  milady: 'milady-maker',
  madlads: 'mad-lads',
  'mad lads': 'mad-lads',
  azuki: 'azuki',
  doodles: 'doodles-official',
  hypurr: 'hypurr',
};

const telegramPublishSchema = z.object({
  name: z.string().min(1).max(60).default('slapface_pack'),
  title: z.string().min(1).max(64).default('SlapFace Meme Pack'),
  userId: z.union([z.string(), z.number()]).optional(),
  emoji: z.string().min(1).max(8).optional(),
  stickers: z.array(stickerSpecSchema).min(1).max(30),
});

const simulateCommandSchema = z.object({
  command: z.string().min(1).max(160),
});

export interface BotRoutesConfig {
  telegram?: TelegramBotService;
  discordPublicKey?: string;
  discordApplicationId?: string;
  publicBaseUrl?: string;
}

async function resolveNftByQuery(
  coingecko: CoinGeckoClient,
  rawQuery: string,
): Promise<ResolvedNftData> {
  const cleaned = rawQuery.trim().toLowerCase();
  const aliased = NFT_ALIASES[cleaned] ?? cleaned.replace(/\s+/g, '-');

  try {
    return await coingecko.getNftById(aliased);
  } catch (err) {
    if (err instanceof CoinGeckoApiError && err.status === 404) {
      const search = await coingecko.search(rawQuery);
      const top = search.nfts[0];
      if (top) {
        return coingecko.getNftById(top.id);
      }
    }
    throw err;
  }
}

function getBaseOrigin(reqUrl: string, configuredBase?: string): string {
  if (configuredBase && configuredBase.trim()) {
    return configuredBase.trim().replace(/\/+$/, '');
  }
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
    const parsed = new URL(reqUrl);
    return parsed.origin;
  } catch {
    return 'http://localhost:3001';
  }
}

function moodColorHex(tier: string): number {
  switch (tier) {
    case 'mega-pump':
      return 0x16a34a;
    case 'green':
      return 0x22c55e;
    case 'crab':
      return 0x38bdf8;
    case 'dip':
      return 0xff5c93;
    default:
      return 0xef4444;
  }
}

function formatFloorLine(nft: ResolvedNftData): string {
  const floor =
    nft.floorPriceNative !== null
      ? `${nft.floorPriceNative.toFixed(2)} ${nft.nativeCurrencySymbol}`
      : 'N/A';
  const delta = formatSignedPercent(nft.floorChange24hUsd);
  return `${nft.name}: **${floor}** (${delta} 24h)`;
}

function formatMemecoinLine(token: MemecoinTarget): string {
  const ticker = getMemecoinTicker(token);
  const mcap = getMemecoinMcap(token);
  const delta = formatSignedPercent(getMemecoinDelta(token));
  const mcapLabel = mcap !== null ? `${formatCompactCurrency(mcap)} MCAP` : 'Live DEX';
  return `${ticker}: **${mcapLabel}** (${delta} 24h)`;
}

function getMemecoinSlugQuery(token: MemecoinTarget): string {
  return token.kind === 'coin' ? token.id : `${token.network}:${token.address}`;
}

export function createBotRoutes(
  coingecko: CoinGeckoClient,
  imageProxy: ImageProxyService,
  config: BotRoutesConfig = {},
) {
  const router = new Hono();
  const telegram =
    config.telegram ??
    new TelegramBotService({
      botToken: process.env.TELEGRAM_BOT_TOKEN,
      ownerUserId: process.env.TELEGRAM_OWNER_USER_ID,
      webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET,
    });

  const discordPublicKey = (config.discordPublicKey ?? process.env.DISCORD_PUBLIC_KEY ?? '').trim();
  const discordApplicationId = (
    config.discordApplicationId ??
    process.env.DISCORD_APPLICATION_ID ??
    ''
  ).trim();
  const configuredPublicBase = config.publicBaseUrl ?? process.env.PUBLIC_BASE_URL;

  router.get('/bots/status', async (c) => {
    const origin = getBaseOrigin(c.req.url, configuredPublicBase);
    let botUsername = telegram.getStatus().botUsername;
    if (telegram.isConfigured() && !botUsername) {
      botUsername = await telegram.getBotUsername().catch(() => null);
    }
    const tgStatus = telegram.getStatus();
    c.header('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    return c.json({
      publicBaseUrl: origin,
      telegram: {
        ...tgStatus,
        botUsername,
        canPublishPack: tgStatus.configured && tgStatus.hasOwnerUserId,
        botUrl: botUsername ? `https://t.me/${botUsername}` : null,
        addToGroupUrl: botUsername ? `https://t.me/${botUsername}?startgroup=true` : null,
        commands: [
          { command: '/raid <ticker|CA> [gif]', description: 'Live memecoin raid sticker or GIF' },
          { command: '/flip <coinA> <coinB>', description: 'Memecoin Flippening VS battle' },
          { command: '/mcap <ticker|CA> [gif]', description: 'MCAP milestone progress flex' },
          { command: '/raidpack <ticker|CA>', description: 'Publish 6-sticker memecoin TG pack' },
          { command: '/meme <nft> [gif]', description: 'Auto-Mood NFT sticker or GIF' },
          { command: '/vs <nftA> <nftB>', description: 'Live NFT Floor Battle VS sticker' },
          { command: '/pack <nft>', description: 'Publish 6-sticker NFT Telegram pack' },
        ],
      },
      discord: {
        configured: discordPublicKey.length === 64,
        hasApplicationId: discordApplicationId.length > 0,
        inviteUrl: discordApplicationId
          ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(discordApplicationId)}&scope=applications.commands`
          : null,
        commands: DISCORD_SLASH_COMMANDS,
      },
    });
  });

  /**
   * 1-Click Telegram Sticker Pack Publisher
   * Rasterizes 1..30 stickers to 512x512 transparent WebP and calls Telegram `createNewStickerSet`,
   * returning a live `https://t.me/addstickers/<pack_name>` install link!
   */
  router.post('/bots/telegram/publish-pack', async (c) => {
    const body = await c.req.json();
    const parsed = telegramPublishSchema.parse(body);

    const renderedStickers = await Promise.all(
      parsed.stickers.map(async (spec) => {
        const resolved = await resolveStickerSources(spec.sources, coingecko, imageProxy, {
          inlineImages: true,
        });
        const webp = await renderStickerOutput(spec, resolved, 'webp', {
          size: 512,
          includeGuides: false,
        });
        return {
          webpBuffer: webp.buffer,
          emoji: parsed.emoji ?? '🔥',
        };
      }),
    );

    const published = await telegram.publishStickerPack({
      name: parsed.name,
      title: parsed.title,
      userId: parsed.userId,
      stickers: renderedStickers,
    });

    return c.json({
      ok: true,
      ...published,
    });
  });

  /**
   * Telegram Bot Webhook (`POST /api/v1/bots/telegram/webhook`)
   * Supports `/meme <nft> [gif]`, `/vs <nftA> <nftB>`, and `/pack <nft>` in Telegram chats.
   */
  router.post('/bots/telegram/webhook', async (c) => {
    const secretHeader = c.req.header('x-telegram-bot-api-secret-token');
    if (!telegram.verifyWebhookSecret(secretHeader)) {
      return c.json(
        { error: { code: 'INVALID_WEBHOOK_SECRET', message: 'Invalid Telegram webhook secret.' } },
        401,
      );
    }

    const update = (await c.req.json()) as {
      message?: {
        chat?: { id?: number | string };
        from?: { id?: number | string };
        text?: string;
      };
    };

    const msg = update.message;
    const chatId = msg?.chat?.id;
    const senderId = msg?.from?.id;
    const text = msg?.text ?? '';

    if (!chatId || !text) {
      return c.json({ ok: true, handled: false });
    }

    const cmd = parseTelegramCommand(text);
    if (!cmd) {
      return c.json({ ok: true, handled: false });
    }

    const origin = getBaseOrigin(c.req.url, configuredPublicBase);

    if (cmd.kind === 'help') {
      await telegram.sendMessage(
        chatId,
        [
          '🚀 SlapFace Memecoin & NFT Sticker Bot (Powered by CoinGecko)',
          '• /raid pepe gif — live memecoin raid sticker (tickers OR Solana/Base/ETH CAs!)',
          '• /flip pepe wif — live Memecoin Flippening VS sticker',
          '• /mcap wif gif — live Market Cap Milestone progress flex',
          '• /raidpack bonk — publish a 6-sticker memecoin TG raid pack!',
          '• /meme pudgy — live NFT floor sticker (add "gif" for animated)',
          '• /vs pudgy bayc — live NFT Floor Battle VS sticker',
          '• /pack milady — publish a 6-sticker NFT Telegram pack',
        ].join('\n'),
        [{ text: 'Open SlapFace Desk', url: origin }],
      );
      return c.json({ ok: true, handled: true, command: 'help' });
    }

    if (cmd.kind === 'meme') {
      const nft = await resolveNftByQuery(coingecko, cmd.query);
      const moodResult = generateAutoMoodSticker(nft);
      const resolved = await resolveStickerSources(moodResult.spec.sources, coingecko, imageProxy, {
        inlineImages: true,
      });
      const remixUrl = `${origin}/nft/${encodeURIComponent(nft.id)}`;

      if (cmd.animated) {
        const gif = await renderStickerOutput(moodResult.spec, resolved, 'gif', { size: 384 });
        await telegram.sendAnimation(
          chatId,
          gif.buffer,
          `${moodResult.mood.emoji} ${nft.name} — ${moodResult.mood.label} (${formatSignedPercent(nft.floorChange24hUsd)})`,
        );
      } else {
        const webp = await renderStickerOutput(moodResult.spec, resolved, 'webp', { size: 512 });
        await telegram.sendSticker(chatId, webp.buffer);
      }

      await telegram.sendMessage(
        chatId,
        `${moodResult.mood.emoji} ${moodResult.mood.label} · ${nft.name} (${formatSignedPercent(nft.floorChange24hUsd)} 24h)`,
        [{ text: '✨ Remix This Meme', url: remixUrl }],
      );
      return c.json({ ok: true, handled: true, command: 'meme', nftId: nft.id });
    }

    if (cmd.kind === 'vs') {
      const [left, right] = await Promise.all([
        resolveNftByQuery(coingecko, cmd.leftQuery),
        resolveNftByQuery(coingecko, cmd.rightQuery),
      ]);
      const battle = generateFloorBattleSticker(left, right);
      const resolved = await resolveStickerSources(battle.spec.sources, coingecko, imageProxy, {
        inlineImages: true,
      });
      const webp = await renderStickerOutput(battle.spec, resolved, 'webp', { size: 512 });
      const remixUrl = `${origin}/vs/${encodeURIComponent(left.id)}/${encodeURIComponent(right.id)}`;

      await telegram.sendSticker(chatId, webp.buffer);
      await telegram.sendMessage(chatId, `⚔️ ${battle.headline} — ${left.name} vs ${right.name}`, [
        { text: '⚔️ Remix Battle', url: remixUrl },
      ]);
      return c.json({ ok: true, handled: true, command: 'vs', winner: battle.winner });
    }

    if (cmd.kind === 'raid') {
      const token = await coingecko.resolveMemecoinTarget(cmd.query);
      const moodResult = generateMemecoinAutoMood(token);
      const resolved = await resolveStickerSources(moodResult.spec.sources, coingecko, imageProxy, {
        inlineImages: true,
      });
      const slugQ = getMemecoinSlugQuery(token);
      const remixUrl = `${origin}/coin/${encodeURIComponent(slugQ)}`;

      if (cmd.animated) {
        const gif = await renderStickerOutput(moodResult.spec, resolved, 'gif', { size: 384 });
        await telegram.sendAnimation(
          chatId,
          gif.buffer,
          `${moodResult.mood.emoji} ${getMemecoinTicker(token)} — ${moodResult.mood.label}`,
        );
      } else {
        const webp = await renderStickerOutput(moodResult.spec, resolved, 'webp', { size: 512 });
        await telegram.sendSticker(chatId, webp.buffer);
      }

      await telegram.sendMessage(
        chatId,
        `${moodResult.mood.emoji} ${formatMemecoinLine(token).replace(/\*\*/g, '')}`,
        [{ text: '🚀 Remix Raid Sticker', url: remixUrl }],
      );
      return c.json({ ok: true, handled: true, command: 'raid', ticker: getMemecoinTicker(token) });
    }

    if (cmd.kind === 'flip') {
      const [left, right] = await Promise.all([
        coingecko.resolveMemecoinTarget(cmd.leftQuery),
        coingecko.resolveMemecoinTarget(cmd.rightQuery),
      ]);
      const battle = generateMemecoinFlipBattle(left, right);
      const resolved = await resolveStickerSources(battle.spec.sources, coingecko, imageProxy, {
        inlineImages: true,
      });
      const remixUrl = `${origin}/flip/${encodeURIComponent(getMemecoinSlugQuery(left))}/${encodeURIComponent(getMemecoinSlugQuery(right))}`;

      if (cmd.animated) {
        const gif = await renderStickerOutput(battle.spec, resolved, 'gif', { size: 384 });
        await telegram.sendAnimation(chatId, gif.buffer, `⚔️ ${battle.headline}`);
      } else {
        const webp = await renderStickerOutput(battle.spec, resolved, 'webp', { size: 512 });
        await telegram.sendSticker(chatId, webp.buffer);
      }

      await telegram.sendMessage(
        chatId,
        `⚔️ ${battle.headline} · ${battle.flipLabel}\n${formatMemecoinLine(left).replace(/\*\*/g, '')} | ${formatMemecoinLine(right).replace(/\*\*/g, '')}`,
        [{ text: '⚔️ Counter-Raid Flip', url: remixUrl }],
      );
      return c.json({ ok: true, handled: true, command: 'flip', winner: battle.winner });
    }

    if (cmd.kind === 'mcap') {
      const token = await coingecko.resolveMemecoinTarget(cmd.query);
      const mcapResult = generateMcapMilestoneSticker(token);
      const resolved = await resolveStickerSources(mcapResult.spec.sources, coingecko, imageProxy, {
        inlineImages: true,
      });
      const slugQ = getMemecoinSlugQuery(token);
      const remixUrl = `${origin}/coin/${encodeURIComponent(slugQ)}`;

      if (cmd.animated) {
        const gif = await renderStickerOutput(mcapResult.spec, resolved, 'gif', { size: 384 });
        await telegram.sendAnimation(
          chatId,
          gif.buffer,
          `🎯 ${getMemecoinTicker(token)} → ${mcapResult.milestone.targetLabel} (${mcapResult.milestone.progressPct}%)`,
        );
      } else {
        const webp = await renderStickerOutput(mcapResult.spec, resolved, 'webp', { size: 512 });
        await telegram.sendSticker(chatId, webp.buffer);
      }

      await telegram.sendMessage(
        chatId,
        `🎯 ${getMemecoinTicker(token)} MCAP: ${mcapResult.milestone.currentLabel} → ${mcapResult.milestone.targetLabel} (${mcapResult.milestone.progressPct}%)`,
        [{ text: '🎯 Tune MCAP Goal', url: remixUrl }],
      );
      return c.json({
        ok: true,
        handled: true,
        command: 'mcap',
        target: mcapResult.milestone.targetLabel,
      });
    }

    if (cmd.kind === 'raidpack') {
      const token = await coingecko.resolveMemecoinTarget(cmd.query);
      const specs = generateMemecoinRaidPack(token);
      const sourceSpec = getMemecoinSourceSpec(token);
      const resolved = await resolveStickerSources([sourceSpec], coingecko, imageProxy, {
        inlineImages: true,
      });
      const renderedStickers = await Promise.all(
        specs.map(async (spec) => ({
          webpBuffer: (await renderStickerOutput(spec, resolved, 'webp', { size: 512 })).buffer,
          emoji: '🚀',
        })),
      );
      const ticker = getMemecoinTicker(token);
      const published = await telegram.publishStickerPack({
        name: `${token.symbol.toLowerCase()}_raid`,
        title: `${ticker} Raid Pack · SlapFace`,
        userId: senderId,
        stickers: renderedStickers,
      });
      await telegram.sendMessage(chatId, `🚀 Cooked a live 6-sticker TG Raid Pack for ${ticker}!`, [
        { text: `➕ Add ${ticker} Raid Pack`, url: published.installUrl },
      ]);
      return c.json({
        ok: true,
        handled: true,
        command: 'raidpack',
        installUrl: published.installUrl,
      });
    }

    // /pack <nft>
    const nft = await resolveNftByQuery(coingecko, cmd.query);
    const specs = generateNftMemePack(nft.id, nft.name);
    const resolved = await resolveStickerSources(
      [{ sourceId: `nft:${nft.id}`, kind: 'nft', id: nft.id }],
      coingecko,
      imageProxy,
      { inlineImages: true },
    );
    const renderedStickers = await Promise.all(
      specs.map(async (spec) => ({
        webpBuffer: (await renderStickerOutput(spec, resolved, 'webp', { size: 512 })).buffer,
        emoji: '🔥',
      })),
    );
    const published = await telegram.publishStickerPack({
      name: `${nft.id}_memes`,
      title: `${nft.name} Memes · SlapFace`,
      userId: senderId,
      stickers: renderedStickers,
    });
    await telegram.sendMessage(chatId, `🎉 Cooked a live 6-sticker pack for ${nft.name}!`, [
      { text: `➕ Add ${nft.name} Pack`, url: published.installUrl },
    ]);
    return c.json({ ok: true, handled: true, command: 'pack', installUrl: published.installUrl });
  });

  /**
   * Discord Interactions Webhook (`POST /api/v1/bots/discord/interactions`)
   * Verifies Ed25519 signature, answers PING, and serves `/meme`, `/vs`, `/pack`.
   */
  router.post('/bots/discord/interactions', async (c) => {
    if (discordPublicKey.length !== 64) {
      return c.json(
        {
          error: {
            code: 'DISCORD_NOT_CONFIGURED',
            message: 'Discord Interactions are not currently enabled on this deployment.',
          },
        },
        503,
      );
    }

    const signature = c.req.header('x-signature-ed25519') ?? '';
    const timestamp = c.req.header('x-signature-timestamp') ?? '';
    const rawBody = await c.req.text();

    const valid = verifyDiscordSignature({
      publicKeyHex: discordPublicKey,
      signatureHex: signature,
      timestamp,
      rawBody,
    });

    if (!valid) {
      return c.text('Invalid request signature', 401);
    }

    const interaction = JSON.parse(rawBody) as {
      type: number;
      data?: {
        name?: string;
        options?: Array<{ name: string; value: string | boolean | number }>;
      };
    };

    // Discord PING verification handshake
    if (interaction.type === 1) {
      return c.json({ type: 1 });
    }

    if (interaction.type !== 2 || !interaction.data?.name) {
      return c.json({ type: 4, data: { content: 'Unsupported interaction type.' } });
    }

    const origin = getBaseOrigin(c.req.url, configuredPublicBase);
    const opts = new Map((interaction.data.options ?? []).map((opt) => [opt.name, opt.value]));
    const cmdName = interaction.data.name.toLowerCase();

    if (cmdName === 'meme') {
      const nftQuery = String(opts.get('nft') ?? 'pudgy-penguins');
      const animated = Boolean(opts.get('animated'));
      const nft = await resolveNftByQuery(coingecko, nftQuery);
      const result = generateAutoMoodSticker(nft);
      const format = animated ? 'gif' : 'png';
      const imageUrl = `${origin}/api/v1/stickers/auto-mood/${encodeURIComponent(nft.id)}?format=${format}&size=${animated ? 384 : 512}`;
      const remixUrl = `${origin}/nft/${encodeURIComponent(nft.id)}`;

      return c.json(
        buildDiscordEmbedResponse({
          title: `${result.mood.emoji} ${nft.name} — ${result.mood.label}`,
          description: formatFloorLine(nft),
          imageUrl,
          colorHex: moodColorHex(result.mood.tier),
          remixUrl,
          downloadUrl: imageUrl,
          downloadLabel: animated ? 'Download GIF' : 'Download 512px PNG',
        }),
      );
    }

    if (cmdName === 'vs') {
      const leftQuery = String(opts.get('left') ?? 'pudgy-penguins');
      const rightQuery = String(opts.get('right') ?? 'bored-ape-yacht-club');
      const animated = Boolean(opts.get('animated'));
      const [left, right] = await Promise.all([
        resolveNftByQuery(coingecko, leftQuery),
        resolveNftByQuery(coingecko, rightQuery),
      ]);
      const battle = generateFloorBattleSticker(left, right);
      const format = animated ? 'gif' : 'png';
      const imageUrl = `${origin}/api/v1/stickers/vs?a=${encodeURIComponent(left.id)}&b=${encodeURIComponent(right.id)}&format=${format}&size=${animated ? 384 : 512}`;
      const remixUrl = `${origin}/vs/${encodeURIComponent(left.id)}/${encodeURIComponent(right.id)}`;

      return c.json(
        buildDiscordEmbedResponse({
          title: `⚔️ ${battle.headline} — ${left.name} vs ${right.name}`,
          description: `${formatFloorLine(left)}\n${formatFloorLine(right)}`,
          imageUrl,
          colorHex: 0xff5c93,
          remixUrl,
          downloadUrl: imageUrl,
          downloadLabel: animated ? 'Download Battle GIF' : 'Download Battle PNG',
        }),
      );
    }

    if (cmdName === 'pack') {
      const nftQuery = String(opts.get('nft') ?? 'pudgy-penguins');
      const nft = await resolveNftByQuery(coingecko, nftQuery);
      const previewUrl = `${origin}/api/v1/stickers/auto-mood/${encodeURIComponent(nft.id)}?format=png&size=512`;
      const zipUrl = `${origin}/api/v1/stickers/meme-pack/${encodeURIComponent(nft.id)}?download=zip&format=webp`;
      const remixUrl = `${origin}/nft/${encodeURIComponent(nft.id)}`;

      return c.json(
        buildDiscordEmbedResponse({
          title: `✨ ${nft.name} — 6-Sticker Viral Pack`,
          description: `${formatFloorLine(nft)}\nIncludes Sweep, LFG Laser, Cope Tears, GM Whale, U Sold?! & Diamond Hands.`,
          imageUrl: previewUrl,
          colorHex: 0x3b6ef8,
          remixUrl,
          downloadUrl: zipUrl,
          downloadLabel: 'Download 6-Pack ZIP',
        }),
      );
    }

    if (cmdName === 'raid') {
      const tokenQuery = String(opts.get('token') ?? 'pepe');
      const animated = Boolean(opts.get('animated'));
      const token = await coingecko.resolveMemecoinTarget(tokenQuery);
      const result = generateMemecoinAutoMood(token);
      const slugQ = getMemecoinSlugQuery(token);
      const format = animated ? 'gif' : 'png';
      const imageUrl = `${origin}/api/v1/stickers/raid/${encodeURIComponent(slugQ)}?format=${format}&size=${animated ? 384 : 512}`;
      const remixUrl = `${origin}/coin/${encodeURIComponent(slugQ)}`;

      return c.json(
        buildDiscordEmbedResponse({
          title: `${result.mood.emoji} ${getMemecoinTicker(token)} — ${result.mood.label}`,
          description: formatMemecoinLine(token),
          imageUrl,
          colorHex: moodColorHex(result.mood.tier),
          remixUrl,
          downloadUrl: imageUrl,
          downloadLabel: animated ? 'Download Raid GIF' : 'Download 512px PNG',
        }),
      );
    }

    if (cmdName === 'flip') {
      const leftQuery = String(opts.get('left') ?? 'pepe');
      const rightQuery = String(opts.get('right') ?? 'dogwifcoin');
      const animated = Boolean(opts.get('animated'));
      const [left, right] = await Promise.all([
        coingecko.resolveMemecoinTarget(leftQuery),
        coingecko.resolveMemecoinTarget(rightQuery),
      ]);
      const battle = generateMemecoinFlipBattle(left, right);
      const leftSlug = getMemecoinSlugQuery(left);
      const rightSlug = getMemecoinSlugQuery(right);
      const format = animated ? 'gif' : 'png';
      const imageUrl = `${origin}/api/v1/stickers/flip?a=${encodeURIComponent(leftSlug)}&b=${encodeURIComponent(rightSlug)}&format=${format}&size=${animated ? 384 : 512}`;
      const remixUrl = `${origin}/flip/${encodeURIComponent(leftSlug)}/${encodeURIComponent(rightSlug)}`;

      return c.json(
        buildDiscordEmbedResponse({
          title: `⚔️ ${battle.headline} · ${battle.flipLabel}`,
          description: `${formatMemecoinLine(left)}\n${formatMemecoinLine(right)}`,
          imageUrl,
          colorHex: 0xff5c93,
          remixUrl,
          downloadUrl: imageUrl,
          downloadLabel: animated ? 'Download Flip GIF' : 'Download Flip PNG',
        }),
      );
    }

    if (cmdName === 'mcap') {
      const tokenQuery = String(opts.get('token') ?? 'pepe');
      const animated = Boolean(opts.get('animated'));
      const token = await coingecko.resolveMemecoinTarget(tokenQuery);
      const mcapResult = generateMcapMilestoneSticker(token);
      const slugQ = getMemecoinSlugQuery(token);
      const format = animated ? 'gif' : 'png';
      const imageUrl = `${origin}/api/v1/stickers/mcap/${encodeURIComponent(slugQ)}?format=${format}&size=${animated ? 384 : 512}`;
      const remixUrl = `${origin}/coin/${encodeURIComponent(slugQ)}`;

      return c.json(
        buildDiscordEmbedResponse({
          title: `🎯 ${getMemecoinTicker(token)} → ${mcapResult.milestone.targetLabel} (${mcapResult.milestone.progressPct}%)`,
          description: formatMemecoinLine(token),
          imageUrl,
          colorHex: 0x2f6bff,
          remixUrl,
          downloadUrl: imageUrl,
          downloadLabel: animated ? 'Download MCAP GIF' : 'Download MCAP PNG',
        }),
      );
    }

    return c.json({
      type: 4,
      data: {
        content: `Unknown command: /${cmdName}. Try /raid, /flip, /mcap, /meme, /vs, or /pack!`,
      },
    });
  });

  /**
   * Zero-token live bot command simulator for testing `/meme`, `/vs`, and `/pack` directly in the Studio UI.
   */
  router.post('/bots/simulate', async (c) => {
    const body = await c.req.json();
    const { command } = simulateCommandSchema.parse(body);
    const parsed = parseTelegramCommand(command);
    if (!parsed || parsed.kind === 'help') {
      return c.json({
        ok: true,
        kind: 'help',
        title: 'SlapFace Bot Commands',
        summary:
          'Try `/raid pepe gif`, `/flip pepe wif`, `/mcap wif`, `/raidpack bonk`, `/meme pudgy`, or `/vs pudgy bayc`.',
      });
    }

    const origin = getBaseOrigin(c.req.url, configuredPublicBase);

    if (parsed.kind === 'meme') {
      const nft = await resolveNftByQuery(coingecko, parsed.query);
      const result = generateAutoMoodSticker(nft);
      const format = parsed.animated ? 'gif' : 'png';
      return c.json({
        ok: true,
        kind: 'meme',
        title: `${result.mood.emoji} ${nft.name} — ${result.mood.label}`,
        summary: formatFloorLine(nft).replace(/\*\*/g, ''),
        imageUrl: `/api/v1/stickers/auto-mood/${encodeURIComponent(nft.id)}?format=${format}&size=${parsed.animated ? 320 : 512}`,
        remixUrl: `${origin}/nft/${encodeURIComponent(nft.id)}`,
        spec: result.spec,
      });
    }

    if (parsed.kind === 'vs') {
      const [left, right] = await Promise.all([
        resolveNftByQuery(coingecko, parsed.leftQuery),
        resolveNftByQuery(coingecko, parsed.rightQuery),
      ]);
      const battle = generateFloorBattleSticker(left, right);
      return c.json({
        ok: true,
        kind: 'vs',
        title: `⚔️ ${battle.headline} — ${left.name} vs ${right.name}`,
        summary: `${formatFloorLine(left).replace(/\*\*/g, '')}  |  ${formatFloorLine(right).replace(/\*\*/g, '')}`,
        imageUrl: `/api/v1/stickers/vs?a=${encodeURIComponent(left.id)}&b=${encodeURIComponent(right.id)}&format=png&size=512`,
        remixUrl: `${origin}/vs/${encodeURIComponent(left.id)}/${encodeURIComponent(right.id)}`,
        spec: battle.spec,
      });
    }

    if (parsed.kind === 'raid') {
      const token = await coingecko.resolveMemecoinTarget(parsed.query);
      const result = generateMemecoinAutoMood(token);
      const slugQ = getMemecoinSlugQuery(token);
      const format = parsed.animated ? 'gif' : 'png';
      return c.json({
        ok: true,
        kind: 'raid',
        title: `${result.mood.emoji} ${getMemecoinTicker(token)} — ${result.mood.label}`,
        summary: formatMemecoinLine(token).replace(/\*\*/g, ''),
        imageUrl: `/api/v1/stickers/raid/${encodeURIComponent(slugQ)}?format=${format}&size=${parsed.animated ? 320 : 512}`,
        remixUrl: `${origin}/coin/${encodeURIComponent(slugQ)}`,
        spec: result.spec,
      });
    }

    if (parsed.kind === 'flip') {
      const [left, right] = await Promise.all([
        coingecko.resolveMemecoinTarget(parsed.leftQuery),
        coingecko.resolveMemecoinTarget(parsed.rightQuery),
      ]);
      const battle = generateMemecoinFlipBattle(left, right);
      const leftSlug = getMemecoinSlugQuery(left);
      const rightSlug = getMemecoinSlugQuery(right);
      const format = parsed.animated ? 'gif' : 'png';
      return c.json({
        ok: true,
        kind: 'flip',
        title: `⚔️ ${battle.headline} · ${battle.flipLabel}`,
        summary: `${formatMemecoinLine(left).replace(/\*\*/g, '')}  |  ${formatMemecoinLine(right).replace(/\*\*/g, '')}`,
        imageUrl: `/api/v1/stickers/flip?a=${encodeURIComponent(leftSlug)}&b=${encodeURIComponent(rightSlug)}&format=${format}&size=${parsed.animated ? 320 : 512}`,
        remixUrl: `${origin}/flip/${encodeURIComponent(leftSlug)}/${encodeURIComponent(rightSlug)}`,
        spec: battle.spec,
      });
    }

    if (parsed.kind === 'mcap') {
      const token = await coingecko.resolveMemecoinTarget(parsed.query);
      const mcapResult = generateMcapMilestoneSticker(token);
      const slugQ = getMemecoinSlugQuery(token);
      const format = parsed.animated ? 'gif' : 'png';
      return c.json({
        ok: true,
        kind: 'mcap',
        title: `🎯 ${getMemecoinTicker(token)} → ${mcapResult.milestone.targetLabel} (${mcapResult.milestone.progressPct}%)`,
        summary: formatMemecoinLine(token).replace(/\*\*/g, ''),
        imageUrl: `/api/v1/stickers/mcap/${encodeURIComponent(slugQ)}?format=${format}&size=${parsed.animated ? 320 : 512}`,
        remixUrl: `${origin}/coin/${encodeURIComponent(slugQ)}`,
        spec: mcapResult.spec,
      });
    }

    if (parsed.kind === 'raidpack') {
      const token = await coingecko.resolveMemecoinTarget(parsed.query);
      const specs = generateMemecoinRaidPack(token);
      const slugQ = getMemecoinSlugQuery(token);
      const ticker = getMemecoinTicker(token);
      return c.json({
        ok: true,
        kind: 'raidpack',
        title: `🚀 ${ticker} — 6-Sticker Raid Pack Ready`,
        summary: `${formatMemecoinLine(token).replace(/\*\*/g, '')} · 6 memecoin raid stickers cooked`,
        imageUrl: `/api/v1/stickers/raid/${encodeURIComponent(slugQ)}?format=png&size=512`,
        downloadUrl: `/api/v1/stickers/raid-pack/${encodeURIComponent(slugQ)}?download=zip&format=webp`,
        remixUrl: `${origin}/coin/${encodeURIComponent(slugQ)}`,
        spec: specs[0]!,
      });
    }

    const nft = await resolveNftByQuery(coingecko, parsed.query);
    const specs = generateNftMemePack(nft.id, nft.name);
    return c.json({
      ok: true,
      kind: 'pack',
      title: `✨ ${nft.name} — 6-Sticker Pack Ready`,
      summary: `${formatFloorLine(nft).replace(/\*\*/g, '')} · 6 reaction stickers cooked`,
      imageUrl: `/api/v1/stickers/auto-mood/${encodeURIComponent(nft.id)}?format=png&size=512`,
      downloadUrl: `/api/v1/stickers/meme-pack/${encodeURIComponent(nft.id)}?download=zip&format=webp`,
      remixUrl: `${origin}/nft/${encodeURIComponent(nft.id)}`,
      spec: specs[0]!,
    });
  });

  return router;
}
