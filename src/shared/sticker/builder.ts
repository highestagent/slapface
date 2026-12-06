import type { DoodleKind } from './doodles.js';
import {
  doodleKindSchema,
  paletteIdSchema,
  shellConfigSchema,
  stickerAnimationSchema,
  stickerFinishSchema,
  stickerShapeSchema,
  stickerSpecSchema,
  type DataSourceSpec,
  type ShellConfig,
  type StatMetric,
  type StickerLayer,
  type StickerLayout,
  type StickerSpec,
} from './schema.js';

interface FreeformPlacement {
  x?: number;
  y?: number;
  scale?: number;
  rotation?: number;
}

export class StickerBuilder {
  private title: string;
  private layoutMode: StickerLayout;
  private shellConfig: ShellConfig;
  private sources: DataSourceSpec[] = [];
  private layers: StickerLayer[] = [];
  private counter = 1;

  constructor(options?: { title?: string; layout?: StickerLayout }) {
    this.title = options?.title ?? 'Custom Sticker';
    this.layoutMode = options?.layout ?? 'stack';
    this.shellConfig = shellConfigSchema.parse({
      shape: options?.layout === 'freeform' ? 'freeform' : 'die-cut-card',
      palette: options?.layout === 'freeform' ? 'candy-pop' : 'paper-ink',
    });
  }

  layout(mode: StickerLayout): this {
    this.layoutMode = mode;
    return this;
  }

  private nextId(prefix: string): string {
    const id = `${prefix}-${this.counter}`;
    this.counter += 1;
    return id;
  }

  private upsertSource(source: DataSourceSpec): this {
    const existingIndex = this.sources.findIndex((s) => s.sourceId === source.sourceId);
    if (existingIndex >= 0) {
      this.sources[existingIndex] = source;
    } else {
      this.sources.push(source);
    }
    return this;
  }

  useCoin(id: string, options?: { sourceId?: string; vsCurrency?: string }): this {
    const sourceId = options?.sourceId ?? `coin:${id}`;
    return this.upsertSource({
      sourceId,
      kind: 'coin',
      id,
      vsCurrency: options?.vsCurrency ?? 'usd',
    });
  }

  useNft(id: string, options?: { sourceId?: string }): this {
    const sourceId = options?.sourceId ?? `nft:${id}`;
    return this.upsertSource({
      sourceId,
      kind: 'nft',
      id,
    });
  }

  useTrending(options?: { sourceId?: string; category?: 'coins' | 'nfts'; limit?: number }): this {
    const category = options?.category ?? 'coins';
    const sourceId = options?.sourceId ?? `trending:${category}`;
    return this.upsertSource({
      sourceId,
      kind: 'trending',
      category,
      limit: options?.limit ?? 3,
    });
  }

  useGlobal(options?: { sourceId?: string }): this {
    const sourceId = options?.sourceId ?? 'global';
    return this.upsertSource({
      sourceId,
      kind: 'global',
    });
  }

  useOnchain(network: string, address: string, options?: { sourceId?: string }): this {
    const sourceId = options?.sourceId ?? `onchain:${network}:${address.slice(0, 8)}`;
    return this.upsertSource({
      sourceId,
      kind: 'onchain',
      network,
      address,
    });
  }

  shell(config: Partial<ShellConfig>): this {
    this.shellConfig = shellConfigSchema.parse({
      ...this.shellConfig,
      ...config,
    });
    return this;
  }

  addAssetImage(
    options: FreeformPlacement & {
      sourceId: string;
      variant?: 'logo' | 'banner';
      mask?: 'circle' | 'squircle' | 'rounded' | 'ring';
      size?: number;
      customImageUrl?: string;
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('img'),
      type: 'asset-image',
      visible: true,
      sourceId: options.sourceId,
      variant: options.variant ?? 'logo',
      mask: options.mask ?? 'circle',
      size: options.size ?? 96,
      customImageUrl: options.customImageUrl,
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addIdentity(
    options: FreeformPlacement & {
      sourceId: string;
      showSymbol?: boolean;
      showRank?: boolean;
      showChain?: boolean;
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('identity'),
      type: 'identity',
      visible: true,
      sourceId: options.sourceId,
      showSymbol: options.showSymbol ?? true,
      showRank: options.showRank ?? true,
      showChain: options.showChain ?? true,
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addPrice(
    options: FreeformPlacement & {
      sourceId: string;
      currencyMode?: 'usd' | 'native' | 'mcap';
      splitDecimals?: boolean;
      size?: 'sm' | 'md' | 'lg';
      label?: string;
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('price'),
      type: 'price',
      visible: true,
      sourceId: options.sourceId,
      currencyMode: options.currencyMode ?? 'usd',
      splitDecimals: options.splitDecimals ?? true,
      size: options.size ?? 'lg',
      label: options.label,
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addDelta(
    options: FreeformPlacement & {
      sourceId: string;
      timeframe?: '24h' | '7d';
      style?: 'pill' | 'inline';
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('delta'),
      type: 'delta',
      visible: true,
      sourceId: options.sourceId,
      timeframe: options.timeframe ?? '24h',
      style: options.style ?? 'pill',
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addSparkline(
    options: FreeformPlacement & {
      sourceId: string;
      fillArea?: boolean;
      showDot?: boolean;
      strokeWidth?: number;
      height?: number;
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('spark'),
      type: 'sparkline',
      visible: true,
      sourceId: options.sourceId,
      fillArea: options.fillArea ?? true,
      showDot: options.showDot ?? true,
      strokeWidth: options.strokeWidth ?? 3.5,
      height: options.height ?? 72,
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addStats(
    options: FreeformPlacement & {
      sourceId: string;
      metrics: StatMetric[];
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('stats'),
      type: 'stats',
      visible: true,
      sourceId: options.sourceId,
      metrics: options.metrics,
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addMcapMilestone(
    options: FreeformPlacement & {
      sourceId: string;
      customTargetUsd?: number;
      style?: 'bar' | 'badge';
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('mcap'),
      type: 'mcap-milestone',
      visible: true,
      sourceId: options.sourceId,
      customTargetUsd: options.customTargetUsd,
      style: options.style ?? 'bar',
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addTrendingStrip(
    options: FreeformPlacement & {
      sourceId: string;
      maxItems?: number;
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('trending'),
      type: 'trending-strip',
      visible: true,
      sourceId: options.sourceId,
      maxItems: options.maxItems ?? 3,
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addCaption(
    options: FreeformPlacement & {
      text: string;
      font?: 'bubbly' | 'display' | 'sans' | 'mono';
      size?: number;
      align?: 'left' | 'center' | 'right';
      pill?: boolean;
      color?: string;
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('caption'),
      type: 'caption',
      visible: true,
      text: options.text,
      font: options.font ?? 'bubbly',
      size: options.size ?? 30,
      align: options.align ?? 'center',
      pill: options.pill ?? false,
      color: options.color,
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  addStamp(
    options: FreeformPlacement & {
      text: string;
      tone?: 'emerald' | 'ink' | 'coral' | 'amber' | 'violet' | 'berry' | 'sky';
      variant?: 'solid' | 'outline';
      placement?: 'top-right' | 'bottom-right' | 'inline';
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('stamp'),
      type: 'stamp',
      visible: true,
      text: options.text,
      tone: options.tone ?? 'emerald',
      rotation: options.rotation ?? -8,
      variant: options.variant ?? 'solid',
      placement: options.placement ?? 'top-right',
      x: options.x,
      y: options.y,
      scale: options.scale,
    });
    return this;
  }

  addDoodle(
    options: FreeformPlacement & {
      kind: DoodleKind;
      size?: number;
      color?: string;
      id?: string;
    },
  ): this {
    this.layers.push({
      id: options.id ?? this.nextId('doodle'),
      type: 'doodle',
      visible: true,
      kind: options.kind,
      size: options.size ?? 82,
      color: options.color,
      x: options.x,
      y: options.y,
      scale: options.scale,
      rotation: options.rotation ?? 0,
    });
    return this;
  }

  build(): StickerSpec {
    return stickerSpecSchema.parse({
      version: 1,
      layout: this.layoutMode,
      title: this.title,
      shell: this.shellConfig,
      sources: this.sources,
      layers: this.layers,
    });
  }
}

export function createSticker(options?: {
  title?: string;
  layout?: StickerLayout;
}): StickerBuilder {
  return new StickerBuilder(options);
}

export interface QuickStickerQuery {
  coin?: string;
  nft?: string;
  trending?: 'coins' | 'nfts';
  global?: boolean;
  vsCurrency?: string;
  blocks?: string;
  shape?: string;
  finish?: string;
  animation?: string;
  palette?: string;
  borderWidth?: number;
  caption?: string;
  stamp?: string;
  doodle?: string;
  title?: string;
}

/**
 * Translates ergonomic query parameters (for GET /api/v1/stickers/quick)
 * into a validated, composable StickerSpec.
 */
export function buildQuickStickerSpec(query: QuickStickerQuery): StickerSpec {
  const hasExplicitSource = Boolean(query.coin || query.nft || query.trending || query.global);
  const coinId = query.coin ?? (hasExplicitSource ? undefined : 'bitcoin');
  const vsCurrency = (query.vsCurrency ?? 'usd').toLowerCase();

  const shapeParsed = stickerShapeSchema.safeParse(query.shape);
  const finishParsed = stickerFinishSchema.safeParse(query.finish);
  const animationParsed = stickerAnimationSchema.safeParse(query.animation);
  const paletteParsed = paletteIdSchema.safeParse(query.palette);
  const isFreeform = shapeParsed.success && shapeParsed.data === 'freeform';

  const builder = createSticker({
    layout: isFreeform ? 'freeform' : 'stack',
    title:
      query.title ??
      (coinId && query.nft
        ? `${coinId.toUpperCase()} × ${query.nft}`
        : (coinId ??
          query.nft ??
          (query.trending ? `Trending ${query.trending}` : 'Market Pulse'))),
  }).shell({
    shape: shapeParsed.success ? shapeParsed.data : 'die-cut-card',
    finish: finishParsed.success ? finishParsed.data : 'vinyl',
    animation: animationParsed.success ? animationParsed.data : 'none',
    palette: paletteParsed.success ? paletteParsed.data : 'paper-ink',
    borderWidth:
      typeof query.borderWidth === 'number' && !Number.isNaN(query.borderWidth)
        ? Math.min(22, Math.max(0, query.borderWidth))
        : 14,
  });

  let primarySourceId = '';

  if (coinId) {
    builder.useCoin(coinId, { vsCurrency });
    primarySourceId = `coin:${coinId}`;
  }
  if (query.nft) {
    builder.useNft(query.nft);
    if (!primarySourceId) primarySourceId = `nft:${query.nft}`;
  }
  if (query.trending) {
    builder.useTrending({ category: query.trending, limit: 3 });
    if (!primarySourceId) primarySourceId = `trending:${query.trending}`;
  }
  if (query.global) {
    builder.useGlobal();
    if (!primarySourceId) primarySourceId = 'global';
  }

  const defaultBlocks =
    coinId && query.nft
      ? ['image', 'identity', 'price', 'delta', 'nft-price', 'stats']
      : query.trending
        ? ['caption', 'trending']
        : query.global && !coinId && !query.nft
          ? ['caption', 'stats']
          : query.nft && !coinId
            ? ['image', 'identity', 'price', 'delta', 'stats']
            : ['image', 'identity', 'price', 'delta', 'sparkline'];

  const requestedBlocks = query.blocks
    ? query.blocks
        .split(',')
        .map((b) => b.trim().toLowerCase())
        .filter(Boolean)
    : defaultBlocks;

  for (const block of requestedBlocks) {
    switch (block) {
      case 'image':
      case 'asset-image':
        if (primarySourceId) {
          builder.addAssetImage({
            sourceId: primarySourceId,
            mask: query.nft && !coinId ? 'squircle' : 'circle',
            size: isFreeform ? 128 : 68,
            x: isFreeform ? 210 : undefined,
            y: isFreeform ? 198 : undefined,
            rotation: isFreeform ? -6 : 0,
          });
          if (coinId && query.nft) {
            builder.addAssetImage({
              sourceId: `nft:${query.nft}`,
              mask: 'squircle',
              size: isFreeform ? 112 : 64,
              x: isFreeform ? 320 : undefined,
              y: isFreeform ? 205 : undefined,
              rotation: isFreeform ? 7 : 0,
            });
          }
        }
        break;
      case 'identity':
        if (primarySourceId) {
          builder.addIdentity({
            sourceId: primarySourceId,
            showRank: true,
            showSymbol: true,
            x: isFreeform ? 256 : undefined,
            y: isFreeform ? 105 : undefined,
          });
        }
        break;
      case 'price':
        if (primarySourceId) {
          builder.addPrice({
            sourceId: primarySourceId,
            currencyMode: query.nft && !coinId ? 'native' : 'usd',
            splitDecimals: true,
            x: isFreeform ? 256 : undefined,
            y: isFreeform ? 316 : undefined,
            rotation: isFreeform ? -2 : 0,
          });
        }
        break;
      case 'nft-price':
        if (query.nft) {
          builder.addPrice({
            sourceId: `nft:${query.nft}`,
            currencyMode: 'native',
            size: 'sm',
            label: 'NFT FLOOR',
            x: isFreeform ? 256 : undefined,
            y: isFreeform ? 382 : undefined,
          });
        }
        break;
      case 'delta':
        if (primarySourceId) {
          builder.addDelta({
            sourceId: primarySourceId,
            timeframe: '24h',
            style: 'pill',
            x: isFreeform ? 360 : undefined,
            y: isFreeform ? 268 : undefined,
            rotation: isFreeform ? 7 : 0,
          });
        }
        break;
      case 'sparkline':
        if (coinId) {
          builder.addSparkline({
            sourceId: `coin:${coinId}`,
            fillArea: true,
            showDot: true,
            x: isFreeform ? 256 : undefined,
            y: isFreeform ? 390 : undefined,
          });
        }
        break;
      case 'stats':
        if (query.global && !coinId && !query.nft) {
          builder.addStats({
            sourceId: 'global',
            metrics: ['fear_greed', 'market_cap', 'btc_dominance'],
            x: isFreeform ? 256 : undefined,
            y: isFreeform ? 320 : undefined,
          });
        } else if (query.nft) {
          builder.addStats({
            sourceId: `nft:${query.nft}`,
            metrics: ['volume_24h', 'holders'],
            x: isFreeform ? 256 : undefined,
            y: isFreeform ? 386 : undefined,
          });
        } else if (coinId) {
          builder.addStats({
            sourceId: `coin:${coinId}`,
            metrics: ['market_cap', 'volume_24h'],
            x: isFreeform ? 256 : undefined,
            y: isFreeform ? 386 : undefined,
          });
        }
        break;
      case 'trending':
      case 'trending-strip':
        if (query.trending) {
          builder.addTrendingStrip({
            sourceId: `trending:${query.trending}`,
            maxItems: 3,
            x: isFreeform ? 256 : undefined,
            y: isFreeform ? 280 : undefined,
          });
        }
        break;
      case 'caption':
        builder.addCaption({
          text:
            query.caption ??
            (query.trending
              ? `TRENDING ${query.trending.toUpperCase()}`
              : query.global
                ? 'MARKET PULSE'
                : 'GM CRYPTO!'),
          font: isFreeform ? 'bubbly' : 'display',
          size: isFreeform ? 32 : 20,
          x: isFreeform ? 256 : undefined,
          y: isFreeform ? 104 : undefined,
          rotation: isFreeform ? -4 : 0,
        });
        break;
      default:
        break;
    }
  }

  if (query.caption && !requestedBlocks.includes('caption')) {
    builder.addCaption({
      text: query.caption,
      font: isFreeform ? 'bubbly' : 'display',
      size: isFreeform ? 32 : 20,
      pill: !isFreeform,
      x: isFreeform ? 256 : undefined,
      y: isFreeform ? 100 : undefined,
      rotation: isFreeform ? -4 : 0,
    });
  }

  if (query.doodle) {
    const doodles = query.doodle
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
    doodles.slice(0, 3).forEach((rawKind, idx) => {
      const parsed = doodleKindSchema.safeParse(rawKind);
      if (parsed.success) {
        builder.addDoodle({
          kind: parsed.data,
          size: 78,
          x: idx === 0 ? 378 : idx === 1 ? 132 : 368,
          y: idx === 0 ? 122 : idx === 1 ? 130 : 370,
          rotation: idx % 2 === 0 ? 12 : -12,
        });
      }
    });
  }

  if (query.stamp) {
    builder.addStamp({
      text: query.stamp,
      tone: 'emerald',
      rotation: -7,
      placement: 'top-right',
      x: isFreeform ? 376 : undefined,
      y: isFreeform ? 128 : undefined,
    });
  }

  return builder.build();
}
