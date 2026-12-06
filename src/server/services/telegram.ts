export class TelegramBotError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'TelegramBotError';
    this.status = status;
    this.code = code;
  }
}

export interface TelegramBotOptions {
  botToken?: string;
  ownerUserId?: string;
  webhookSecret?: string;
  fetchImpl?: typeof fetch;
}

export interface PublishedTelegramPack {
  packName: string;
  title: string;
  stickerCount: number;
  installUrl: string;
  botUsername: string;
}

export type ParsedBotCommand =
  | { kind: 'meme'; query: string; animated: boolean }
  | { kind: 'vs'; leftQuery: string; rightQuery: string }
  | { kind: 'pack'; query: string }
  | { kind: 'raid'; query: string; animated: boolean }
  | { kind: 'flip'; leftQuery: string; rightQuery: string; animated: boolean }
  | { kind: 'mcap'; query: string; animated: boolean }
  | { kind: 'raidpack'; query: string }
  | { kind: 'help' };

export function parseTelegramCommand(rawText: string): ParsedBotCommand | null {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith('/')) return null;

  const parts = trimmed.split(/\s+/);
  const head = (parts[0] ?? '').toLowerCase().replace(/@[a-z0-9_]+$/i, '');
  const args = parts.slice(1);

  if (head === '/meme' || head === '/mood' || head === '/sticker') {
    const animated = args.some((a) => a.toLowerCase() === 'gif' || a.toLowerCase() === '--gif');
    const cleaned = args.filter((a) => a.toLowerCase() !== 'gif' && a.toLowerCase() !== '--gif');
    return {
      kind: 'meme',
      query: cleaned.join(' ').trim() || 'pudgy-penguins',
      animated,
    };
  }

  if (head === '/vs' || head === '/battle') {
    const joined = args.join(' ').trim();
    if (joined.toLowerCase().includes(' vs ')) {
      const [left, right] = joined.split(/\s+vs\s+/i);
      return {
        kind: 'vs',
        leftQuery: left?.trim() || 'pudgy-penguins',
        rightQuery: right?.trim() || 'bored-ape-yacht-club',
      };
    }
    return {
      kind: 'vs',
      leftQuery: args[0]?.trim() || 'pudgy-penguins',
      rightQuery: args[1]?.trim() || 'bored-ape-yacht-club',
    };
  }

  if (head === '/pack' || head === '/memepack') {
    return {
      kind: 'pack',
      query: args.join(' ').trim() || 'pudgy-penguins',
    };
  }

  if (head === '/raid' || head === '/coin') {
    const animated = args.some((a) => a.toLowerCase() === 'gif' || a.toLowerCase() === '--gif');
    const cleaned = args.filter((a) => a.toLowerCase() !== 'gif' && a.toLowerCase() !== '--gif');
    return {
      kind: 'raid',
      query: cleaned.join(' ').trim() || 'pepe',
      animated,
    };
  }

  if (head === '/flip' || head === '/flippening') {
    const animated = args.some((a) => a.toLowerCase() === 'gif' || a.toLowerCase() === '--gif');
    const cleaned = args.filter((a) => a.toLowerCase() !== 'gif' && a.toLowerCase() !== '--gif');
    const joined = cleaned.join(' ').trim();
    if (joined.toLowerCase().includes(' vs ')) {
      const [left, right] = joined.split(/\s+vs\s+/i);
      return {
        kind: 'flip',
        leftQuery: left?.trim() || 'pepe',
        rightQuery: right?.trim() || 'dogwifcoin',
        animated,
      };
    }
    return {
      kind: 'flip',
      leftQuery: cleaned[0]?.trim() || 'pepe',
      rightQuery: cleaned[1]?.trim() || 'dogwifcoin',
      animated,
    };
  }

  if (head === '/mcap' || head === '/milestone') {
    const animated = args.some((a) => a.toLowerCase() === 'gif' || a.toLowerCase() === '--gif');
    const cleaned = args.filter((a) => a.toLowerCase() !== 'gif' && a.toLowerCase() !== '--gif');
    return {
      kind: 'mcap',
      query: cleaned.join(' ').trim() || 'pepe',
      animated,
    };
  }

  if (head === '/raidpack' || head === '/coinpack') {
    return {
      kind: 'raidpack',
      query: args.join(' ').trim() || 'pepe',
    };
  }

  if (head === '/start' || head === '/help') {
    return { kind: 'help' };
  }

  return null;
}

export function sanitizeTelegramPackSlug(name: string, botUsername: string): string {
  const cleanBot = botUsername.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'slapfacebot';
  const suffix = `_by_${cleanBot}`;
  const maxPrefix = Math.max(4, 64 - suffix.length - 5);
  let base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');

  if (!base || !/^[a-z]/.test(base)) {
    base = `gs_${base || 'pack'}`;
  }
  const rand = Math.random().toString(36).slice(2, 6);
  const trimmed = base.slice(0, maxPrefix).replace(/_+$/g, '');
  return `${trimmed}_${rand}${suffix}`;
}

export class TelegramBotService {
  private readonly botToken: string;
  private readonly defaultOwnerUserId: string;
  private readonly webhookSecret: string;
  private readonly fetchImpl: typeof fetch;
  private cachedBotUsername: string | null = null;

  constructor(options: TelegramBotOptions = {}) {
    this.botToken = options.botToken?.trim() ?? '';
    this.defaultOwnerUserId = options.ownerUserId?.trim() ?? '';
    this.webhookSecret = options.webhookSecret?.trim() ?? '';
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return this.botToken.length > 0;
  }

  getDefaultOwnerUserId(): string {
    return this.defaultOwnerUserId;
  }

  verifyWebhookSecret(headerValue: string | undefined): boolean {
    if (!this.webhookSecret) return true;
    return headerValue === this.webhookSecret;
  }

  getStatus(): {
    configured: boolean;
    hasOwnerUserId: boolean;
    hasWebhookSecret: boolean;
    botUsername: string | null;
  } {
    return {
      configured: this.isConfigured(),
      hasOwnerUserId: this.defaultOwnerUserId.length > 0,
      hasWebhookSecret: this.webhookSecret.length > 0,
      botUsername: this.cachedBotUsername,
    };
  }

  private apiUrl(method: string): string {
    return `https://api.telegram.org/bot${this.botToken}/${method}`;
  }

  private ensureConfigured(): void {
    if (!this.isConfigured()) {
      throw new TelegramBotError(
        503,
        'TELEGRAM_NOT_CONFIGURED',
        'Telegram pack publishing is temporarily unavailable — download the 512px WebP ZIP pack instead.',
      );
    }
  }

  async getBotUsername(): Promise<string> {
    this.ensureConfigured();
    if (this.cachedBotUsername) return this.cachedBotUsername;

    const res = await this.fetchImpl(this.apiUrl('getMe'));
    const json = (await res.json()) as {
      ok?: boolean;
      description?: string;
      result?: { username?: string };
    };
    if (!res.ok || !json.ok || !json.result?.username) {
      throw new TelegramBotError(
        502,
        'TELEGRAM_API_ERROR',
        json.description ?? 'Failed to fetch Telegram bot identity via getMe.',
      );
    }
    this.cachedBotUsername = json.result.username;
    return this.cachedBotUsername;
  }

  async publishStickerPack(params: {
    name: string;
    title: string;
    userId?: string | number;
    stickers: Array<{ webpBuffer: Buffer; emoji?: string }>;
  }): Promise<PublishedTelegramPack> {
    this.ensureConfigured();

    const resolvedUserId = String(params.userId ?? this.defaultOwnerUserId).trim();
    if (!/^\d+$/.test(resolvedUserId)) {
      throw new TelegramBotError(
        400,
        'TELEGRAM_USER_ID_REQUIRED',
        'Direct web publishing is not enabled yet — download the 512px WebP ZIP pack or type /pack in Telegram!',
      );
    }

    if (params.stickers.length === 0) {
      throw new TelegramBotError(400, 'EMPTY_STICKER_PACK', 'At least 1 sticker is required.');
    }

    const botUsername = await this.getBotUsername();
    const packName = sanitizeTelegramPackSlug(params.name, botUsername);
    const title = params.title.trim().slice(0, 64) || 'SlapFace Meme Pack';

    const form = new FormData();
    form.set('user_id', resolvedUserId);
    form.set('name', packName);
    form.set('title', title);
    form.set('sticker_type', 'regular');

    const inputStickers = params.stickers.slice(0, 30).map((item, idx) => {
      const attachKey = `sticker_${idx}`;
      form.append(
        attachKey,
        new Blob([new Uint8Array(item.webpBuffer)], { type: 'image/webp' }),
        `${attachKey}.webp`,
      );
      return {
        sticker: `attach://${attachKey}`,
        format: 'static',
        emoji_list: [item.emoji ?? '🔥'],
      };
    });

    form.set('stickers', JSON.stringify(inputStickers));

    const res = await this.fetchImpl(this.apiUrl('createNewStickerSet'), {
      method: 'POST',
      body: form,
    });
    const json = (await res.json()) as { ok?: boolean; description?: string };

    if (!res.ok || !json.ok) {
      throw new TelegramBotError(
        502,
        'TELEGRAM_PUBLISH_FAILED',
        json.description ?? 'Telegram createNewStickerSet rejected the request.',
      );
    }

    return {
      packName,
      title,
      stickerCount: inputStickers.length,
      installUrl: `https://t.me/addstickers/${packName}`,
      botUsername,
    };
  }

  async sendSticker(chatId: string | number, webpBuffer: Buffer): Promise<void> {
    this.ensureConfigured();
    const form = new FormData();
    form.set('chat_id', String(chatId));
    form.append(
      'sticker',
      new Blob([new Uint8Array(webpBuffer)], { type: 'image/webp' }),
      'sticker.webp',
    );
    const res = await this.fetchImpl(this.apiUrl('sendSticker'), { method: 'POST', body: form });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { description?: string };
      throw new TelegramBotError(
        502,
        'TELEGRAM_SEND_FAILED',
        body.description ?? 'Failed to send Telegram sticker.',
      );
    }
  }

  async sendAnimation(chatId: string | number, gifBuffer: Buffer, caption?: string): Promise<void> {
    this.ensureConfigured();
    const form = new FormData();
    form.set('chat_id', String(chatId));
    if (caption) form.set('caption', caption);
    form.append(
      'animation',
      new Blob([new Uint8Array(gifBuffer)], { type: 'image/gif' }),
      'meme.gif',
    );
    const res = await this.fetchImpl(this.apiUrl('sendAnimation'), { method: 'POST', body: form });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { description?: string };
      throw new TelegramBotError(
        502,
        'TELEGRAM_SEND_FAILED',
        body.description ?? 'Failed to send Telegram GIF animation.',
      );
    }
  }

  async sendMessage(
    chatId: string | number,
    text: string,
    buttons?: Array<{ text: string; url: string }>,
  ): Promise<void> {
    this.ensureConfigured();
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    };
    if (buttons && buttons.length > 0) {
      payload.reply_markup = {
        inline_keyboard: [buttons.map((b) => ({ text: b.text, url: b.url }))],
      };
    }
    const res = await this.fetchImpl(this.apiUrl('sendMessage'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { description?: string };
      throw new TelegramBotError(
        502,
        'TELEGRAM_SEND_FAILED',
        body.description ?? 'Failed to send Telegram message.',
      );
    }
  }
}
