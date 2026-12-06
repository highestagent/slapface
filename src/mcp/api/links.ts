/**
 * Pure URL builders for SlapFace's GET-renderable stickers, zip packs, OG cards and
 * shareable landing pages. Every sticker URL is a live, cacheable image an agent can
 * embed, post, or hand to a user — no API key, no upload step.
 */
import { buildUrl, normalizeBaseUrl, type Query } from './http.js';
import {
  STICKER_FORMATS,
  type MemecoinTarget,
  type PackFormat,
  type QuickStickerParams,
  type StickerFormat,
} from './types.js';

export interface RenderOptions {
  size?: number;
}

export type FormatUrls = Record<StickerFormat, string>;

const seg = (value: string) => encodeURIComponent(value.trim());

/**
 * Canonical, re-resolvable query for a resolved memecoin: the CoinGecko id for listed coins,
 * `network:address` for onchain tokens. Using it keeps links stable even for ambiguous tickers.
 */
export function memecoinSlug(token: MemecoinTarget): string {
  return token.kind === 'coin' ? token.id : `${token.network}:${token.address}`;
}

export class SlapFaceLinks {
  readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = normalizeBaseUrl(baseUrl);
  }

  private url(path: string, query?: Query) {
    return buildUrl(this.baseUrl, path, query);
  }

  /** Expands a per-format URL factory into `{ png, gif, webp, awebp, svg }`. */
  private allFormats(make: (format: StickerFormat) => string): FormatUrls {
    return Object.fromEntries(STICKER_FORMATS.map((f) => [f, make(f)])) as FormatUrls;
  }

  // ---- Memecoins ---------------------------------------------------------------------------

  raid(query: string, format: StickerFormat, opts: RenderOptions = {}) {
    return this.url(`/api/v1/stickers/raid/${seg(query)}`, { format, size: opts.size });
  }
  raidFormats(query: string, opts?: RenderOptions) {
    return this.allFormats((f) => this.raid(query, f, opts));
  }

  flip(a: string, b: string, format: StickerFormat, opts: RenderOptions = {}) {
    return this.url('/api/v1/stickers/flip', { a: a.trim(), b: b.trim(), format, size: opts.size });
  }
  flipFormats(a: string, b: string, opts?: RenderOptions) {
    return this.allFormats((f) => this.flip(a, b, f, opts));
  }

  mcap(query: string, format: StickerFormat, opts: RenderOptions & { target?: number } = {}) {
    return this.url(`/api/v1/stickers/mcap/${seg(query)}`, {
      target: opts.target,
      format,
      size: opts.size,
    });
  }
  mcapFormats(query: string, opts?: RenderOptions & { target?: number }) {
    return this.allFormats((f) => this.mcap(query, f, opts));
  }

  raidPackZip(query: string, format: PackFormat = 'webp', opts: RenderOptions = {}) {
    return this.url(`/api/v1/stickers/raid-pack/${seg(query)}`, {
      download: 'zip',
      format,
      size: opts.size,
    });
  }

  // ---- NFTs ---------------------------------------------------------------------------------

  autoMood(nftId: string, format: StickerFormat, opts: RenderOptions = {}) {
    return this.url(`/api/v1/stickers/auto-mood/${seg(nftId)}`, { format, size: opts.size });
  }
  autoMoodFormats(nftId: string, opts?: RenderOptions) {
    return this.allFormats((f) => this.autoMood(nftId, f, opts));
  }

  floorBattle(a: string, b: string, format: StickerFormat, opts: RenderOptions = {}) {
    return this.url('/api/v1/stickers/vs', { a: a.trim(), b: b.trim(), format, size: opts.size });
  }
  floorBattleFormats(a: string, b: string, opts?: RenderOptions) {
    return this.allFormats((f) => this.floorBattle(a, b, f, opts));
  }

  memePackZip(nftId: string, format: PackFormat = 'webp', opts: RenderOptions = {}) {
    return this.url(`/api/v1/stickers/meme-pack/${seg(nftId)}`, {
      download: 'zip',
      format,
      size: opts.size,
    });
  }

  // ---- Composer -----------------------------------------------------------------------------

  quick(params: QuickStickerParams, format: StickerFormat, opts: RenderOptions = {}) {
    return this.url('/api/v1/stickers/quick', { ...params, format, size: opts.size });
  }
  quickFormats(params: QuickStickerParams, opts?: RenderOptions) {
    return this.allFormats((f) => this.quick(params, f, opts));
  }

  // ---- Share pages (OG-card landing pages that open the studio) ------------------------------

  coinPage(query: string) {
    return this.url(`/coin/${seg(query)}`);
  }
  flipPage(a: string, b: string) {
    return this.url(`/flip/${seg(a)}/${seg(b)}`);
  }
  nftPage(nftId: string) {
    return this.url(`/nft/${seg(nftId)}`);
  }
  vsPage(a: string, b: string) {
    return this.url(`/vs/${seg(a)}/${seg(b)}`);
  }

  /** Makes an API-relative path (as returned by `/bots/simulate`) absolute. */
  absolute(pathOrUrl: string) {
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    return `${this.baseUrl}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
  }
}
