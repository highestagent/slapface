/**
 * Response shapes of the SlapFace REST API (`/api/v1`). Type-only re-use of the shared
 * sticker engine + server payload types keeps the MCP client in lockstep with the API.
 */
import type { SearchResultPayload, TrendingPayload } from '../../server/services/coingecko.js';
import type {
  AnimationPresetMeta,
  AutoMoodResult,
  DataSourceSpec,
  DoodleMeta,
  FloorBattleResult,
  HotMemecoinMatchup,
  HotVsMatchup,
  McapMilestoneInfo,
  MemecoinAutoMoodResult,
  MemecoinFlipBattleResult,
  MemecoinMilestoneResult,
  MemecoinTarget,
  ResolvedCoinData,
  ResolvedNftData,
  StickerPalette,
  StickerRecipe,
  StickerSpec,
} from '../../shared/sticker/index.js';

export type {
  DataSourceSpec,
  McapMilestoneInfo,
  MemecoinTarget,
  ResolvedCoinData,
  ResolvedNftData,
  StickerSpec,
};

/** Image formats every SlapFace sticker endpoint can render. `gif`/`awebp` loop. */
export const STICKER_FORMATS = ['png', 'gif', 'webp', 'awebp', 'svg'] as const;
export type StickerFormat = (typeof STICKER_FORMATS)[number];

/** Zip pack formats (`all` bundles WebP + PNG + SVG). */
export const PACK_FORMATS = ['webp', 'png', 'svg', 'all'] as const;
export type PackFormat = (typeof PACK_FORMATS)[number];

export const STICKER_MIN_SIZE = 128;
export const STICKER_MAX_SIZE = 1024;

export type SearchResponse = { query: string } & SearchResultPayload;
export type TrendingResponse = TrendingPayload;

export interface MemecoinMarketsResponse {
  category: 'meme-token';
  count: number;
  coins: ResolvedCoinData[];
}

export interface MemecoinResolveResponse {
  query: string;
  token: MemecoinTarget;
  sourceSpec: DataSourceSpec;
  milestone: McapMilestoneInfo;
}

export interface NftResponse {
  nft: ResolvedNftData;
}

export interface CoinResponse {
  coin: ResolvedCoinData;
}

export interface PresetsResponse {
  recipes: StickerRecipe[];
  shapes: string[];
  finishes: string[];
  animations: AnimationPresetMeta[];
  animationIds: string[];
  hotVsMatchups: HotVsMatchup[];
  hotMemecoinMatchups: HotMemecoinMatchup[];
  palettes: StickerPalette[];
  doodles: DoodleMeta[];
  statMetrics: string[];
  layerTypes: string[];
}

export type RaidStickerResponse = MemecoinAutoMoodResult;
export type FlipBattleResponse = MemecoinFlipBattleResult & {
  leftToken: MemecoinTarget;
  rightToken: MemecoinTarget;
};
export type McapMilestoneResponse = MemecoinMilestoneResult;
export type AutoMoodResponse = AutoMoodResult;
export type FloorBattleResponse = FloorBattleResult;

export interface RaidPackResponse {
  token: MemecoinTarget;
  sourceSpec: DataSourceSpec;
  count: number;
  stickers: StickerSpec[];
}

export interface MemePackResponse {
  nft: ResolvedNftData;
  count: number;
  stickers: StickerSpec[];
}

export interface ShareResponse {
  ok: true;
  id: string;
  url: string;
  ogImageUrl: string;
  expiresAt: string;
  ttlDays: number;
  backend: string;
}

export interface BotSimulateResponse {
  ok: boolean;
  kind: 'help' | 'meme' | 'vs' | 'raid' | 'flip' | 'mcap' | 'raidpack' | 'pack';
  title: string;
  summary: string;
  /** Relative to the API origin (e.g. `/api/v1/stickers/raid/pepe?format=png`). */
  imageUrl?: string;
  downloadUrl?: string;
  remixUrl?: string;
  spec?: StickerSpec;
}

export interface BotStatusResponse {
  publicBaseUrl: string;
  telegram: {
    configured: boolean;
    botUsername: string | null;
    canPublishPack: boolean;
    botUrl: string | null;
    addToGroupUrl: string | null;
    commands: Array<{ command: string; description: string }>;
  };
  discord: {
    configured: boolean;
    hasApplicationId: boolean;
    inviteUrl: string | null;
    commands: Array<{
      name: string;
      description: string;
      options?: Array<{ name: string; description: string; required?: boolean }>;
    }>;
  };
}

/** Ergonomic params for `GET /stickers/quick` (mirrors the API query string). */
export interface QuickStickerParams {
  coin?: string;
  nft?: string;
  trending?: 'coins' | 'nfts';
  global?: boolean;
  vs_currency?: string;
  blocks?: string;
  shape?: string;
  finish?: string;
  animation?: string;
  palette?: string;
  border_width?: number;
  caption?: string;
  stamp?: string;
  doodle?: string;
  title?: string;
}
