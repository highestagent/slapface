/**
 * Typed client for the SlapFace REST API. One method per endpoint the MCP exposes,
 * plus `links` for building live render URLs and share pages without a round trip.
 */
import { HttpCore, type BinaryPayload, type FetchLike } from './http.js';
import { SlapFaceLinks } from './links.js';
import type {
  AutoMoodResponse,
  BotSimulateResponse,
  BotStatusResponse,
  CoinResponse,
  FlipBattleResponse,
  FloorBattleResponse,
  McapMilestoneResponse,
  MemePackResponse,
  MemecoinMarketsResponse,
  MemecoinResolveResponse,
  NftResponse,
  PackFormat,
  PresetsResponse,
  QuickStickerParams,
  RaidPackResponse,
  RaidStickerResponse,
  SearchResponse,
  ShareResponse,
  StickerFormat,
  StickerSpec,
  TrendingResponse,
} from './types.js';

export const DEFAULT_SLAPFACE_API_URL = 'https://slapface.vercel.app';

export interface SlapFaceClientOptions {
  /** API origin, e.g. `https://slapface.vercel.app` or `http://localhost:3001`. */
  baseUrl?: string;
  fetch?: FetchLike;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface RenderParams {
  format?: StickerFormat;
  size?: number;
}

export type MemecoinMarketsOrder =
  'market_cap_desc' | 'market_cap_asc' | 'volume_desc' | 'volume_asc' | 'id_asc' | 'id_desc';

const enc = (value: string) => encodeURIComponent(value.trim());

export class SlapFaceClient {
  readonly http: HttpCore;
  readonly links: SlapFaceLinks;

  constructor(options: SlapFaceClientOptions = {}) {
    this.http = new HttpCore({
      baseUrl: options.baseUrl ?? DEFAULT_SLAPFACE_API_URL,
      fetch: options.fetch,
      timeoutMs: options.timeoutMs,
      headers: options.headers,
    });
    this.links = new SlapFaceLinks(this.http.baseUrl);
  }

  get baseUrl(): string {
    return this.http.baseUrl;
  }

  // ---- Discovery & market data ---------------------------------------------------------------

  search(query: string) {
    return this.http.getJson<SearchResponse>('/api/v1/search', { q: query });
  }

  trending() {
    return this.http.getJson<TrendingResponse>('/api/v1/trending');
  }

  memecoinMarkets(params: { order?: MemecoinMarketsOrder; perPage?: number; page?: number } = {}) {
    return this.http.getJson<MemecoinMarketsResponse>('/api/v1/memecoins/markets', {
      order: params.order,
      per_page: params.perPage,
      page: params.page,
    });
  }

  /** Resolves a ticker (`$PEPE`), CoinGecko id, name, or raw contract address. */
  resolveMemecoin(query: string) {
    return this.http.getJson<MemecoinResolveResponse>('/api/v1/memecoins/resolve', { q: query });
  }

  getCoin(id: string) {
    return this.http.getJson<CoinResponse>(`/api/v1/coins/${enc(id)}`);
  }

  getNft(id: string) {
    return this.http.getJson<NftResponse>(`/api/v1/nfts/${enc(id)}`);
  }

  presets() {
    return this.http.getJson<PresetsResponse>('/api/v1/stickers/presets');
  }

  // ---- Memecoin stickers (JSON metadata + spec) ---------------------------------------------

  raidSticker(query: string) {
    return this.http.getJson<RaidStickerResponse>(`/api/v1/stickers/raid/${enc(query)}`);
  }

  flipBattle(a: string, b: string) {
    return this.http.getJson<FlipBattleResponse>('/api/v1/stickers/flip', { a, b });
  }

  mcapMilestone(query: string, targetUsd?: number) {
    return this.http.getJson<McapMilestoneResponse>(`/api/v1/stickers/mcap/${enc(query)}`, {
      target: targetUsd,
    });
  }

  /** 6-sticker raid pack. A `customImageUrl` (PNG/JPEG data URI ≤ ~50 KB) swaps in a mascot. */
  raidPack(query: string, customImageUrl?: string) {
    if (customImageUrl) {
      return this.http.postJson<RaidPackResponse>('/api/v1/stickers/raid-pack', {
        query,
        customImageUrl,
      });
    }
    return this.http.getJson<RaidPackResponse>(`/api/v1/stickers/raid-pack/${enc(query)}`);
  }

  // ---- NFT stickers --------------------------------------------------------------------------

  autoMood(nftId: string) {
    return this.http.getJson<AutoMoodResponse>(`/api/v1/stickers/auto-mood/${enc(nftId)}`);
  }

  floorBattle(a: string, b: string) {
    return this.http.getJson<FloorBattleResponse>('/api/v1/stickers/vs', { a, b });
  }

  memePack(nftId: string) {
    return this.http.getJson<MemePackResponse>(`/api/v1/stickers/meme-pack/${enc(nftId)}`);
  }

  // ---- Rendering -----------------------------------------------------------------------------

  /** Renders any StickerSpec (from a generator, recipe, or hand-built) to an image. */
  render(spec: StickerSpec | Record<string, unknown>, params: RenderParams = {}) {
    return this.http.postBinary('/api/v1/stickers/render', {
      spec,
      format: params.format ?? 'png',
      size: params.size ?? 512,
    });
  }

  /** Downloads the bytes behind any SlapFace GET URL (sticker render, zip pack, OG card). */
  async download(urlOrPath: string): Promise<BinaryPayload> {
    const absolute = this.links.absolute(urlOrPath);
    if (!absolute.startsWith(`${this.baseUrl}/`)) {
      throw new Error(`Refusing to fetch a non-SlapFace URL: ${absolute}`);
    }
    const url = new URL(absolute);
    return this.http.getBinary(url.pathname, Object.fromEntries(url.searchParams));
  }

  quickSticker(params: QuickStickerParams, render: RenderParams = {}) {
    return this.download(this.links.quick(params, render.format ?? 'png', { size: render.size }));
  }

  /** Zips up to 30 specs (e.g. a custom-mascot raid pack) into a sticker pack. */
  packZip(
    specs: Array<StickerSpec | Record<string, unknown>>,
    options: { name?: string; format?: PackFormat; size?: number } = {},
  ) {
    return this.http.postBinary('/api/v1/stickers/pack', {
      name: options.name ?? 'slapface-pack',
      format: options.format ?? 'webp',
      size: options.size ?? 512,
      stickers: specs,
    });
  }

  // ---- Sharing & bots -----------------------------------------------------------------------

  /** Stores a spec and returns a short `/m/:id` link with a 1200×630 OG card (14-day TTL). */
  share(spec: StickerSpec | Record<string, unknown>) {
    return this.http.postJson<ShareResponse>('/api/v1/shares', { spec });
  }

  botStatus() {
    return this.http.getJson<BotStatusResponse>('/api/v1/bots/status');
  }

  /** Runs a Telegram/Discord bot command (e.g. `/raid pepe gif`) without a bot token. */
  simulateBotCommand(command: string) {
    return this.http.postJson<BotSimulateResponse>('/api/v1/bots/simulate', { command });
  }
}
