import { z } from 'zod';
import { DOODLE_KINDS } from './doodles.js';

export const stickerShapeSchema = z.enum([
  'freeform',
  'cloud-puff',
  'scalloped-seal',
  'starburst',
  'heart',
  'speech-bubble',
  'die-cut-card',
  'squircle',
  'circle-seal',
  'pill',
  'ticket-stub',
]);

export const stickerFinishSchema = z.enum(['vinyl', 'gloss', 'holo', 'matte', 'outline']);

export const stickerAnimationSchema = z.enum(['none', 'bounce', 'laser', 'wobble', 'holo-shine']);

export const paletteIdSchema = z.enum([
  'candy-pop',
  'butter-mint',
  'bubblegum',
  'sky-bounce',
  'paper-ink',
  'gecko-mint',
  'obsidian-gold',
  'slate-cobalt',
  'terracotta-cream',
  'cyber-lime',
]);

export const stickerLayoutSchema = z.enum(['freeform', 'stack']);

export const exportFormatSchema = z.enum(['svg', 'png', 'webp', 'gif', 'awebp']);

export const doodleKindSchema = z.enum(DOODLE_KINDS);

export const statMetricSchema = z.enum([
  'market_cap',
  'volume_24h',
  'rank',
  'ath_change',
  'holders',
  'supply',
  'btc_dominance',
  'fear_greed',
]);

export const coinSourceSchema = z.object({
  sourceId: z.string().min(1).max(64),
  kind: z.literal('coin'),
  id: z.string().min(1).max(100),
  vsCurrency: z.string().min(2).max(10).default('usd'),
});

export const nftSourceSchema = z.object({
  sourceId: z.string().min(1).max(64),
  kind: z.literal('nft'),
  id: z.string().min(1).max(120),
});

export const trendingSourceSchema = z.object({
  sourceId: z.string().min(1).max(64),
  kind: z.literal('trending'),
  category: z.enum(['coins', 'nfts']).default('coins'),
  limit: z.number().int().min(1).max(5).default(3),
});

export const globalSourceSchema = z.object({
  sourceId: z.string().min(1).max(64),
  kind: z.literal('global'),
});

export const onchainSourceSchema = z.object({
  sourceId: z.string().min(1).max(64),
  kind: z.literal('onchain'),
  network: z.string().min(1).max(40),
  address: z.string().min(4).max(120),
});

export const dataSourceSpecSchema = z.discriminatedUnion('kind', [
  coinSourceSchema,
  nftSourceSchema,
  trendingSourceSchema,
  globalSourceSchema,
  onchainSourceSchema,
]);

const baseLayerFields = {
  id: z.string().min(1).max(64),
  visible: z.boolean().default(true),
  /** Freeform canvas center X (0..512). Optional for backward-compatible stack mode. */
  x: z.number().min(24).max(488).optional(),
  /** Freeform canvas center Y (0..512). Optional for backward-compatible stack mode. */
  y: z.number().min(24).max(488).optional(),
  /** Uniform scale multiplier for freeform direct manipulation. */
  scale: z.number().min(0.35).max(2.4).optional(),
  /** Rotation in degrees for freeform manipulation. */
  rotation: z.number().min(-180).max(180).default(0),
};

export const assetImageLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('asset-image'),
  sourceId: z.string().min(1),
  variant: z.enum(['logo', 'banner']).default('logo'),
  mask: z.enum(['circle', 'squircle', 'rounded', 'ring']).default('circle'),
  size: z.number().min(32).max(200).default(96),
  /** Optional client-compressed PNG/JPEG data URI for custom uploaded community mascots. */
  customImageUrl: z
    .string()
    .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/)
    .max(68_000)
    .optional(),
});

export const identityLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('identity'),
  sourceId: z.string().min(1),
  showSymbol: z.boolean().default(true),
  showRank: z.boolean().default(true),
  showChain: z.boolean().default(true),
});

export const priceLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('price'),
  sourceId: z.string().min(1),
  currencyMode: z.enum(['usd', 'native', 'mcap']).default('usd'),
  splitDecimals: z.boolean().default(true),
  size: z.enum(['sm', 'md', 'lg']).default('lg'),
  label: z.string().max(24).optional(),
});

export const deltaLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('delta'),
  sourceId: z.string().min(1),
  timeframe: z.enum(['24h', '7d']).default('24h'),
  style: z.enum(['pill', 'inline']).default('pill'),
});

export const sparklineLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('sparkline'),
  sourceId: z.string().min(1),
  fillArea: z.boolean().default(true),
  showDot: z.boolean().default(true),
  strokeWidth: z.number().min(1.5).max(6).default(3.5),
  height: z.number().min(40).max(120).default(72),
});

export const statsLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('stats'),
  sourceId: z.string().min(1),
  metrics: z.array(statMetricSchema).min(1).max(3).default(['market_cap', 'volume_24h']),
});

export const trendingStripLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('trending-strip'),
  sourceId: z.string().min(1),
  maxItems: z.number().int().min(1).max(4).default(3),
});

export const captionLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('caption'),
  text: z.string().min(1).max(60),
  font: z.enum(['bubbly', 'display', 'sans', 'mono']).default('bubbly'),
  size: z.number().min(12).max(52).default(30),
  align: z.enum(['left', 'center', 'right']).default('center'),
  pill: z.boolean().default(false),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

export const stampLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('stamp'),
  text: z.string().min(1).max(24),
  tone: z.enum(['emerald', 'ink', 'coral', 'amber', 'violet', 'berry', 'sky']).default('emerald'),
  rotation: z.number().min(-180).max(180).default(-8),
  variant: z.enum(['solid', 'outline']).default('solid'),
  placement: z.enum(['top-right', 'bottom-right', 'inline']).default('top-right'),
});

export const doodleLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('doodle'),
  kind: doodleKindSchema.default('sparkles'),
  size: z.number().min(32).max(180).default(82),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

export const mcapMilestoneLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('mcap-milestone'),
  sourceId: z.string().min(1),
  customTargetUsd: z.number().positive().max(10_000_000_000_000).optional(),
  style: z.enum(['bar', 'badge']).default('bar'),
});

export const stickerLayerSchema = z.discriminatedUnion('type', [
  assetImageLayerSchema,
  identityLayerSchema,
  priceLayerSchema,
  deltaLayerSchema,
  sparklineLayerSchema,
  statsLayerSchema,
  trendingStripLayerSchema,
  captionLayerSchema,
  stampLayerSchema,
  doodleLayerSchema,
  mcapMilestoneLayerSchema,
]);

export const shellConfigSchema = z.object({
  shape: stickerShapeSchema.default('freeform'),
  palette: paletteIdSchema.default('candy-pop'),
  finish: stickerFinishSchema.default('vinyl'),
  animation: stickerAnimationSchema.default('none'),
  borderWidth: z.number().min(0).max(22).default(14),
  accentOverride: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  backgroundOverride: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  showAttribution: z.boolean().default(true),
});

export const stickerSpecSchema = z.object({
  version: z.literal(1).default(1),
  layout: stickerLayoutSchema.default('stack'),
  title: z.string().min(1).max(80).default('Untitled Sticker'),
  shell: shellConfigSchema.default({}),
  sources: z.array(dataSourceSpecSchema).max(6).default([]),
  layers: z.array(stickerLayerSchema).min(1).max(16),
});

export const renderRequestSchema = z.object({
  spec: stickerSpecSchema,
  format: exportFormatSchema.default('png'),
  size: z.number().int().min(128).max(1024).default(512),
  includeGuides: z.boolean().default(false),
});

export const packExportRequestSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-zA-Z0-9 _-]+$/)
    .default('slapface-pack'),
  format: z.enum(['webp', 'png', 'svg', 'all']).default('webp'),
  size: z.number().int().min(128).max(1024).default(512),
  stickers: z.array(stickerSpecSchema).min(1).max(30),
});

export type StickerShape = z.infer<typeof stickerShapeSchema>;
export type StickerFinish = z.infer<typeof stickerFinishSchema>;
export type StickerAnimation = z.infer<typeof stickerAnimationSchema>;
export type PaletteId = z.infer<typeof paletteIdSchema>;
export type StickerLayout = z.infer<typeof stickerLayoutSchema>;
export type ExportFormat = z.infer<typeof exportFormatSchema>;
export type StatMetric = z.infer<typeof statMetricSchema>;
export type DataSourceSpec = z.infer<typeof dataSourceSpecSchema>;
export type StickerLayer = z.infer<typeof stickerLayerSchema>;
export type ShellConfig = z.infer<typeof shellConfigSchema>;
export type StickerSpec = z.infer<typeof stickerSpecSchema>;
export type RenderRequest = z.infer<typeof renderRequestSchema>;
export type PackExportRequest = z.infer<typeof packExportRequestSchema>;

/** Resolved runtime market data bound to a DataSourceSpec */
export interface ResolvedCoinData {
  kind: 'coin';
  id: string;
  name: string;
  symbol: string;
  vsCurrency: string;
  imageUrl: string | null;
  currentPrice: number | null;
  priceChange24h: number | null;
  priceChange7d: number | null;
  marketCap: number | null;
  marketCapRank: number | null;
  volume24h: number | null;
  athChangePercentage: number | null;
  circulatingSupply: number | null;
  sparkline7d: number[];
  lastUpdated: string | null;
}

export interface ResolvedNftData {
  kind: 'nft';
  id: string;
  name: string;
  symbol: string;
  platform: string;
  imageUrl: string | null;
  bannerUrl: string | null;
  nativeCurrencySymbol: string;
  floorPriceNative: number | null;
  floorPriceUsd: number | null;
  floorChange24hUsd: number | null;
  floorChange7dUsd: number | null;
  marketCapUsd: number | null;
  marketCapRank: number | null;
  volume24hUsd: number | null;
  uniqueAddresses: number | null;
  totalSupply: number | null;
}

export interface ResolvedTrendingItem {
  id: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceLabel: string;
  change24h: number | null;
  rank: number;
}

export interface ResolvedTrendingData {
  kind: 'trending';
  category: 'coins' | 'nfts';
  items: ResolvedTrendingItem[];
}

export interface ResolvedGlobalData {
  kind: 'global';
  totalMarketCapUsd: number | null;
  totalVolume24hUsd: number | null;
  marketCapChange24hUsd: number | null;
  btcDominance: number | null;
  ethDominance: number | null;
  activeCryptocurrencies: number | null;
  fearAndGreed: {
    value: number;
    sentiment: string;
  } | null;
}

export interface ResolvedOnchainData {
  kind: 'onchain';
  network: string;
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number | null;
  priceChange24h: number | null;
  volume24hUsd: number | null;
  marketCapUsd: number | null;
}

export type ResolvedSourceData =
  | ResolvedCoinData
  | ResolvedNftData
  | ResolvedTrendingData
  | ResolvedGlobalData
  | ResolvedOnchainData;

export type ResolvedSourceMap = Record<string, ResolvedSourceData>;
