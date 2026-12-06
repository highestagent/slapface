import { createSticker } from './builder.js';
import { formatCompactCurrency } from './format.js';
import type {
  DataSourceSpec,
  ResolvedCoinData,
  ResolvedOnchainData,
  StickerSpec,
} from './schema.js';
import { classifyMarketMood, type AutoMoodMeta } from './viral.js';

export type MemecoinTarget = ResolvedCoinData | ResolvedOnchainData;

export interface HotMemecoinMatchup {
  label: string;
  leftQuery: string;
  rightQuery: string;
}

export const HOT_MEMECOIN_MATCHUPS: HotMemecoinMatchup[] = [
  { label: 'PEPE vs WIF', leftQuery: 'pepe', rightQuery: 'dogwifcoin' },
  { label: 'DOGE vs SHIB', leftQuery: 'dogecoin', rightQuery: 'shiba-inu' },
  { label: 'BONK vs WIF', leftQuery: 'bonk', rightQuery: 'dogwifcoin' },
  { label: 'SPX vs PEPE', leftQuery: 'spx6900', rightQuery: 'pepe' },
];

export const MCAP_MILESTONE_TIERS: number[] = [
  100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000,
  250_000_000, 500_000_000, 1_000_000_000, 5_000_000_000, 10_000_000_000, 25_000_000_000,
  50_000_000_000, 100_000_000_000, 500_000_000_000, 1_000_000_000_000,
];

export interface McapMilestoneInfo {
  currentUsd: number | null;
  currentLabel: string;
  targetUsd: number;
  targetLabel: string;
  progressPct: number;
  multipleToTarget: number | null;
  reached: boolean;
  headline: string;
}

export interface MemecoinAutoMoodResult {
  mood: AutoMoodMeta;
  change24h: number | null;
  token: MemecoinTarget;
  sourceSpec: DataSourceSpec;
  milestone: McapMilestoneInfo;
  spec: StickerSpec;
}

export interface MemecoinFlipBattleResult {
  winner: 'left' | 'right' | 'tie';
  headline: string;
  margin24h: number | null;
  flipLabel: string;
  flipMultiple: number | null;
  left: MemecoinTarget;
  right: MemecoinTarget;
  leftSource: DataSourceSpec;
  rightSource: DataSourceSpec;
  spec: StickerSpec;
}

export interface MemecoinMilestoneResult {
  token: MemecoinTarget;
  sourceSpec: DataSourceSpec;
  milestone: McapMilestoneInfo;
  spec: StickerSpec;
}

export function formatMilestoneTier(usd: number): string {
  if (usd >= 1e12) return `$${Number((usd / 1e12).toFixed(1))}T`;
  if (usd >= 1e9) return `$${Number((usd / 1e9).toFixed(1))}B`;
  if (usd >= 1e6) return `$${Number((usd / 1e6).toFixed(1))}M`;
  if (usd >= 1e3) return `$${Math.round(usd / 1e3)}K`;
  return `$${Math.round(usd)}`;
}

export function computeMcapMilestone(
  currentUsd: number | null,
  customTargetUsd?: number,
): McapMilestoneInfo {
  if (currentUsd === null || !Number.isFinite(currentUsd) || currentUsd <= 0) {
    const target = customTargetUsd ?? 1_000_000;
    const targetLabel = formatMilestoneTier(target);
    return {
      currentUsd: null,
      currentLabel: 'LIVE MCAP',
      targetUsd: target,
      targetLabel,
      progressPct: 18,
      multipleToTarget: null,
      reached: false,
      headline: `SEND TO ${targetLabel}!!`,
    };
  }

  let targetUsd = customTargetUsd ?? MCAP_MILESTONE_TIERS[MCAP_MILESTONE_TIERS.length - 1]!;
  if (!customTargetUsd) {
    for (const tier of MCAP_MILESTONE_TIERS) {
      if (tier > currentUsd * 1.04) {
        targetUsd = tier;
        break;
      }
    }
  }

  const reached = currentUsd >= targetUsd;
  const progressPct = reached
    ? 100
    : Math.max(4, Math.min(99, Math.round((currentUsd / targetUsd) * 100)));
  const multipleToTarget = reached ? 1 : Number((targetUsd / currentUsd).toFixed(1));
  const currentLabel = formatCompactCurrency(currentUsd, 'usd');
  const targetLabel = formatMilestoneTier(targetUsd);

  const headline = reached
    ? `HIT ${targetLabel} MCAP!!`
    : progressPct >= 80
      ? `ALMOST ${targetLabel}!!`
      : `NEXT STOP ${targetLabel}!`;

  return {
    currentUsd,
    currentLabel,
    targetUsd,
    targetLabel,
    progressPct,
    multipleToTarget,
    reached,
    headline,
  };
}

export function getMemecoinSourceSpec(target: MemecoinTarget): DataSourceSpec {
  if (target.kind === 'coin') {
    return {
      sourceId: `coin:${target.id}`,
      kind: 'coin',
      id: target.id,
      vsCurrency: target.vsCurrency || 'usd',
    };
  }
  const cleanNet = target.network.toLowerCase();
  return {
    sourceId: `onchain:${cleanNet}:${target.address.slice(0, 8)}`,
    kind: 'onchain',
    network: cleanNet,
    address: target.address,
  };
}

export function getMemecoinMcap(target: MemecoinTarget): number | null {
  return target.kind === 'coin' ? target.marketCap : target.marketCapUsd;
}

export function getMemecoinDelta(target: MemecoinTarget): number | null {
  return target.priceChange24h;
}

export function getMemecoinTicker(target: MemecoinTarget): string {
  const clean = target.symbol.trim().replace(/^\$+/, '').toUpperCase().slice(0, 10);
  return `$${clean || 'MEME'}`;
}

function attachTargetSource(
  builder: ReturnType<typeof createSticker>,
  target: MemecoinTarget,
): string {
  const spec = getMemecoinSourceSpec(target);
  if (spec.kind === 'coin') {
    builder.useCoin(spec.id, { sourceId: spec.sourceId, vsCurrency: spec.vsCurrency });
  } else if (spec.kind === 'onchain') {
    builder.useOnchain(spec.network, spec.address, { sourceId: spec.sourceId });
  }
  return spec.sourceId;
}

/**
 * Generates a live market-reactive Auto-Mood raid sticker for any memecoin or DEX contract address.
 */
export function generateMemecoinAutoMood(
  target: MemecoinTarget,
  customImageUrl?: string,
): MemecoinAutoMoodResult {
  const delta = getMemecoinDelta(target);
  const mood = classifyMarketMood(delta);
  const mcap = getMemecoinMcap(target);
  const milestone = computeMcapMilestone(mcap);
  const ticker = getMemecoinTicker(target);
  const hasMcap = mcap !== null && mcap > 0;
  const priceMode = hasMcap ? 'mcap' : 'usd';
  const priceLabel = hasMcap ? `${ticker} MCAP` : `${ticker} PRICE`;

  const builder = createSticker({
    title: `${ticker} — ${mood.label}`,
    layout: 'freeform',
  });
  const srcId = attachTargetSource(builder, target);
  const sourceSpec = getMemecoinSourceSpec(target);

  switch (mood.tier) {
    case 'mega-pump':
      builder
        .shell({
          shape: 'freeform',
          palette: 'candy-pop',
          finish: 'holo',
          animation: 'laser',
          borderWidth: 14,
        })
        .addCaption({
          text: `${ticker} SEND IT!!`,
          font: 'bubbly',
          size: 36,
          color: '#FFD43B',
          x: 256,
          y: 86,
          rotation: -4,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'circle',
          size: 160,
          customImageUrl,
          x: 252,
          y: 236,
          rotation: -3,
        })
        .addDoodle({ kind: 'laser-eyes', size: 138, x: 266, y: 222, rotation: -3 })
        .addDoodle({ kind: 'rocket', size: 84, x: 384, y: 156, rotation: 16 })
        .addDoodle({ kind: 'money-wings', size: 84, x: 122, y: 168, rotation: -14 })
        .addStamp({ text: 'PUMPING', tone: 'emerald', x: 382, y: 312, rotation: 9 })
        .addDelta({ sourceId: srcId, timeframe: '24h', x: 130, y: 320, rotation: -8 })
        .addPrice({
          sourceId: srcId,
          currencyMode: priceMode,
          size: 'md',
          label: priceLabel,
          x: 256,
          y: 388,
          rotation: 1,
        });
      break;

    case 'green':
      builder
        .shell({
          shape: 'freeform',
          palette: 'butter-mint',
          finish: 'gloss',
          animation: 'bounce',
          borderWidth: 14,
        })
        .addCaption({
          text: `${ticker} HIGHER!`,
          font: 'bubbly',
          size: 38,
          color: '#22C55E',
          x: 256,
          y: 88,
          rotation: -3,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'circle',
          size: 160,
          customImageUrl,
          x: 252,
          y: 240,
          rotation: -2,
        })
        .addDoodle({ kind: 'crown', size: 88, x: 244, y: 146, rotation: -8 })
        .addDoodle({ kind: 'shades', size: 108, x: 252, y: 222, rotation: -2 })
        .addDoodle({ kind: 'sparkles', size: 74, x: 380, y: 170, rotation: 12 })
        .addDelta({ sourceId: srcId, timeframe: '24h', x: 374, y: 322, rotation: 8 })
        .addPrice({
          sourceId: srcId,
          currencyMode: priceMode,
          size: 'md',
          label: priceLabel,
          x: 256,
          y: 388,
          rotation: 1,
        });
      break;

    case 'crab':
      builder
        .shell({
          shape: 'freeform',
          palette: 'sky-bounce',
          finish: 'vinyl',
          animation: 'wobble',
          borderWidth: 14,
        })
        .addCaption({
          text: `${ticker} LOADING…`,
          font: 'bubbly',
          size: 35,
          color: '#38BDF8',
          x: 256,
          y: 90,
          rotation: 2,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'circle',
          size: 156,
          customImageUrl,
          x: 256,
          y: 238,
          rotation: 2,
        })
        .addDoodle({ kind: 'shades', size: 104, x: 256, y: 222, rotation: 2 })
        .addDoodle({ kind: 'diamond', size: 76, x: 380, y: 168, rotation: 12 })
        .addStamp({ text: 'COILING', tone: 'sky', x: 376, y: 320, rotation: -6 })
        .addPrice({
          sourceId: srcId,
          currencyMode: priceMode,
          size: 'md',
          label: priceLabel,
          x: 256,
          y: 388,
          rotation: -1,
        });
      break;

    case 'dip':
      builder
        .shell({
          shape: 'freeform',
          palette: 'bubblegum',
          finish: 'vinyl',
          animation: 'wobble',
          borderWidth: 14,
        })
        .addCaption({
          text: 'JEETS OUT!',
          font: 'bubbly',
          size: 38,
          color: '#FF5C93',
          x: 256,
          y: 90,
          rotation: 3,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'circle',
          size: 158,
          customImageUrl,
          x: 254,
          y: 238,
          rotation: 3,
        })
        .addDoodle({ kind: 'tears', size: 118, x: 254, y: 260, rotation: 3 })
        .addDoodle({ kind: 'diamond', size: 72, x: 130, y: 176, rotation: -12 })
        .addDelta({ sourceId: srcId, timeframe: '24h', x: 374, y: 322, rotation: -7 })
        .addStamp({ text: 'BUY DIP', tone: 'emerald', x: 132, y: 318, rotation: -9 })
        .addPrice({
          sourceId: srcId,
          currencyMode: priceMode,
          size: 'md',
          label: priceLabel,
          x: 256,
          y: 388,
          rotation: -2,
        });
      break;

    case 'rekt':
      builder
        .shell({
          shape: 'freeform',
          palette: 'candy-pop',
          finish: 'outline',
          animation: 'bounce',
          borderWidth: 14,
        })
        .addCaption({
          text: `${ticker} SALE!!`,
          font: 'bubbly',
          size: 38,
          color: '#FF3B3B',
          x: 256,
          y: 88,
          rotation: -5,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'circle',
          size: 158,
          customImageUrl,
          x: 254,
          y: 236,
          rotation: 4,
        })
        .addDoodle({ kind: 'tears', size: 116, x: 254, y: 256, rotation: 4 })
        .addDoodle({ kind: 'clown-nose', size: 54, x: 254, y: 246, rotation: 0 })
        .addStamp({ text: 'CTO TIME', tone: 'coral', x: 130, y: 318, rotation: -10 })
        .addDelta({ sourceId: srcId, timeframe: '24h', x: 374, y: 322, rotation: 7 })
        .addPrice({
          sourceId: srcId,
          currencyMode: priceMode,
          size: 'md',
          label: priceLabel,
          x: 256,
          y: 388,
          rotation: -2,
        });
      break;
  }

  return {
    mood,
    change24h: delta,
    token: target,
    sourceSpec,
    milestone,
    spec: builder.build(),
  };
}

/**
 * Generates a complete 6-sticker Memecoin Raid Pack for any CoinGecko memecoin
 * or GeckoTerminal DEX Contract Address (with optional custom mascot artwork).
 */
export function generateMemecoinRaidPack(
  target: MemecoinTarget,
  customImageUrl?: string,
): StickerSpec[] {
  const ticker = getMemecoinTicker(target);
  const mcap = getMemecoinMcap(target);
  const milestone = computeMcapMilestone(mcap);
  const hasMcap = mcap !== null && mcap > 0;
  const priceMode = hasMcap ? 'mcap' : 'usd';
  const priceLabel = hasMcap ? `${ticker} MCAP` : `${ticker} PRICE`;
  const hasSparkline = target.kind === 'coin' && target.sparkline7d.length >= 2;

  const makeBase = (title: string) => {
    const b = createSticker({ title, layout: 'freeform' });
    const srcId = attachTargetSource(b, target);
    return { b, srcId };
  };

  // 1. SEND IT! — Flagship Laser Eyes Raid Sticker
  const s1 = makeBase(`${ticker} — Send It`);
  s1.b
    .shell({
      shape: 'freeform',
      palette: 'candy-pop',
      finish: 'holo',
      animation: 'laser',
      borderWidth: 14,
    })
    .addCaption({
      text: 'SEND IT!!',
      font: 'bubbly',
      size: 40,
      color: '#FFD43B',
      x: 256,
      y: 86,
      rotation: -4,
    })
    .addAssetImage({
      sourceId: s1.srcId,
      mask: 'circle',
      size: 162,
      customImageUrl,
      x: 250,
      y: 236,
      rotation: -4,
    })
    .addDoodle({ kind: 'laser-eyes', size: 140, x: 264, y: 222, rotation: -4 })
    .addDoodle({ kind: 'rocket', size: 84, x: 382, y: 158, rotation: 16 })
    .addStamp({ text: ticker, tone: 'berry', x: 132, y: 168, rotation: -12 })
    .addDelta({ sourceId: s1.srcId, timeframe: '24h', x: 376, y: 316, rotation: 7 })
    .addPrice({
      sourceId: s1.srcId,
      currencyMode: priceMode,
      size: 'md',
      label: priceLabel,
      x: 256,
      y: 388,
      rotation: 1,
    });

  // 2. HIGHER — Crown + Live MCAP Milestone Progress Bar
  const s2 = makeBase(`${ticker} — Higher`);
  s2.b
    .shell({
      shape: 'freeform',
      palette: 'butter-mint',
      finish: 'gloss',
      animation: 'bounce',
      borderWidth: 14,
    })
    .addCaption({
      text: `${ticker} HIGHER!`,
      font: 'bubbly',
      size: 36,
      color: '#22C55E',
      x: 256,
      y: 84,
      rotation: -2,
    })
    .addAssetImage({
      sourceId: s2.srcId,
      mask: 'circle',
      size: 152,
      customImageUrl,
      x: 256,
      y: 224,
      rotation: -2,
    })
    .addDoodle({ kind: 'crown', size: 84, x: 248, y: 136, rotation: -8 })
    .addDoodle({ kind: 'shades', size: 102, x: 256, y: 210, rotation: -2 })
    .addDoodle({ kind: 'sparkles', size: 70, x: 380, y: 174, rotation: 12 })
    .addMcapMilestone({
      sourceId: s2.srcId,
      x: 256,
      y: 378,
      rotation: 1,
    });

  // 3. JEETS OUT — Paperhand Shakeout Meme
  const s3 = makeBase(`${ticker} — Jeets Out`);
  s3.b
    .shell({
      shape: 'freeform',
      palette: 'bubblegum',
      finish: 'vinyl',
      animation: 'wobble',
      borderWidth: 14,
    })
    .addCaption({
      text: 'JEETS OUT!',
      font: 'bubbly',
      size: 38,
      color: '#FF5C93',
      x: 256,
      y: 88,
      rotation: 4,
    })
    .addAssetImage({
      sourceId: s3.srcId,
      mask: 'circle',
      size: 158,
      customImageUrl,
      x: 254,
      y: 236,
      rotation: 3,
    })
    .addDoodle({ kind: 'tears', size: 118, x: 254, y: 258, rotation: 3 })
    .addDoodle({ kind: 'sweat', size: 62, x: 366, y: 166, rotation: 12 })
    .addStamp({ text: 'DIAMOND', tone: 'sky', x: 134, y: 318, rotation: -10 })
    .addPrice({
      sourceId: s3.srcId,
      currencyMode: priceMode,
      size: 'md',
      label: priceLabel,
      x: 256,
      y: 388,
      rotation: -1,
    });

  // 4. BUY THE DIP — Live Spot Price + Money Wings
  const s4 = makeBase(`${ticker} — Buy The Dip`);
  s4.b
    .shell({
      shape: 'freeform',
      palette: 'sky-bounce',
      finish: 'vinyl',
      animation: 'bounce',
      borderWidth: 14,
    })
    .addCaption({
      text: 'BUY THE DIP',
      font: 'bubbly',
      size: 34,
      color: '#38BDF8',
      x: 256,
      y: 88,
      rotation: -3,
    })
    .addAssetImage({
      sourceId: s4.srcId,
      mask: 'circle',
      size: 154,
      customImageUrl,
      x: 256,
      y: 234,
      rotation: 2,
    })
    .addDoodle({ kind: 'diamond', size: 78, x: 126, y: 224, rotation: -14 })
    .addDoodle({ kind: 'money-wings', size: 84, x: 384, y: 214, rotation: 14 })
    .addDelta({ sourceId: s4.srcId, timeframe: '24h', x: 372, y: 318, rotation: 7 })
    .addPrice({
      sourceId: s4.srcId,
      currencyMode: 'usd',
      size: 'md',
      label: `${ticker} LIVE`,
      x: 256,
      y: 388,
      rotation: 0,
    });

  // 5. CHART FLEX — Live 7d Sparkline (Coins) or Live Volume/MCAP Stats (DEX CA)
  const s5 = makeBase(`${ticker} — Chart Flex`);
  s5.b
    .shell({
      shape: 'freeform',
      palette: 'obsidian-gold',
      finish: 'holo',
      animation: 'holo-shine',
      borderWidth: 14,
    })
    .addCaption({
      text: 'WE ARE SO BACK',
      font: 'bubbly',
      size: 31,
      color: '#FFD43B',
      x: 256,
      y: 82,
      rotation: -2,
    })
    .addAssetImage({
      sourceId: s5.srcId,
      mask: 'ring',
      size: 136,
      customImageUrl,
      x: 156,
      y: 214,
      rotation: -6,
    })
    .addDoodle({ kind: 'flame', size: 80, x: 240, y: 170, rotation: 8 })
    .addDelta({ sourceId: s5.srcId, timeframe: '24h', x: 356, y: 196, rotation: 6 })
    .addStamp({ text: ticker, tone: 'amber', x: 356, y: 256, rotation: -4 });

  if (hasSparkline) {
    s5.b.addSparkline({
      sourceId: s5.srcId,
      fillArea: true,
      showDot: true,
      height: 64,
      x: 256,
      y: 374,
      rotation: 0,
    });
  } else {
    s5.b.addStats({
      sourceId: s5.srcId,
      metrics: ['market_cap', 'volume_24h'],
      x: 256,
      y: 374,
      rotation: 0,
    });
  }

  // 6. MCAP MILESTONE TARGET — Next Psychological Tier Raid Sticker
  const s6 = makeBase(`${ticker} — ${milestone.targetLabel} Next`);
  s6.b
    .shell({
      shape: 'freeform',
      palette: 'candy-pop',
      finish: 'outline',
      animation: 'bounce',
      borderWidth: 14,
    })
    .addCaption({
      text: milestone.headline,
      font: 'bubbly',
      size: 32,
      color: '#FFD43B',
      x: 256,
      y: 84,
      rotation: -3,
    })
    .addAssetImage({
      sourceId: s6.srcId,
      mask: 'squircle',
      size: 148,
      customImageUrl,
      x: 256,
      y: 222,
      rotation: 3,
    })
    .addDoodle({ kind: 'shades', size: 100, x: 256, y: 208, rotation: 3 })
    .addDoodle({ kind: 'rocket', size: 78, x: 128, y: 186, rotation: -16 })
    .addStamp({ text: 'CTO RAID', tone: 'violet', x: 380, y: 180, rotation: 10 })
    .addMcapMilestone({
      sourceId: s6.srcId,
      x: 256,
      y: 378,
      rotation: 0,
    });

  return [s1.b.build(), s2.b.build(), s3.b.build(), s4.b.build(), s5.b.build(), s6.b.build()];
}

/**
 * Memecoin Flippening VS Arena — pits any two coins or DEX CAs head-to-head on
 * live 24h % pump AND Market Cap flippening multiple.
 */
export function generateMemecoinFlipBattle(
  left: MemecoinTarget,
  right: MemecoinTarget,
): MemecoinFlipBattleResult {
  const leftDelta = getMemecoinDelta(left);
  const rightDelta = getMemecoinDelta(right);
  const leftMcap = getMemecoinMcap(left);
  const rightMcap = getMemecoinMcap(right);

  let winner: 'left' | 'right' | 'tie' = 'tie';
  let margin24h: number | null = null;

  if (leftDelta !== null && rightDelta !== null) {
    margin24h = Number((leftDelta - rightDelta).toFixed(2));
    if (Math.abs(margin24h) < 0.25) winner = 'tie';
    else winner = margin24h > 0 ? 'left' : 'right';
  } else if (leftMcap !== null && rightMcap !== null) {
    if (leftMcap > rightMcap) winner = 'left';
    else if (rightMcap > leftMcap) winner = 'right';
  }

  let flipMultiple: number | null = null;
  let flipLabel = 'MCAP WAR';
  if (leftMcap && rightMcap && leftMcap > 0 && rightMcap > 0) {
    const ratio = Math.max(leftMcap, rightMcap) / Math.min(leftMcap, rightMcap);
    flipMultiple = Number(ratio.toFixed(1));
    if (ratio < 1.15) {
      flipLabel = 'FLIP WATCH!!';
    } else if (ratio < 100) {
      flipLabel = `${flipMultiple}X TO FLIP`;
    } else {
      flipLabel = `${Math.round(ratio)}X GAP`;
    }
  }

  const absMargin = margin24h !== null ? Math.abs(margin24h) : 0;
  const headline =
    winner === 'tie'
      ? 'DEAD HEAT!!'
      : absMargin >= 12
        ? 'MOGGED!!'
        : absMargin >= 3
          ? 'FLIPPING!'
          : 'MEME WAR!';

  const leftTicker = getMemecoinTicker(left);
  const rightTicker = getMemecoinTicker(right);
  const leftSource = getMemecoinSourceSpec(left);
  const rightSource = getMemecoinSourceSpec(right);

  const builder = createSticker({
    title: `${leftTicker} vs ${rightTicker}`,
    layout: 'freeform',
  });
  const leftId = attachTargetSource(builder, left);
  const rightId = attachTargetSource(builder, right);

  builder
    .shell({
      shape: 'freeform',
      palette: 'candy-pop',
      finish: 'vinyl',
      animation: 'bounce',
      borderWidth: 14,
    })
    .addCaption({
      text: headline,
      font: 'bubbly',
      size: 38,
      color: '#FFD43B',
      x: 256,
      y: 80,
      rotation: -2,
    })
    .addAssetImage({
      sourceId: leftId,
      mask: 'circle',
      size: 132,
      x: 136,
      y: 214,
      rotation: -5,
    })
    .addAssetImage({
      sourceId: rightId,
      mask: 'circle',
      size: 132,
      x: 376,
      y: 214,
      rotation: 5,
    })
    .addStamp({
      text: 'VS',
      tone: 'berry',
      x: 256,
      y: 204,
      rotation: -8,
      scale: 1.12,
    })
    .addStamp({
      text: flipLabel,
      tone: 'amber',
      x: 256,
      y: 274,
      rotation: 2,
      scale: 0.86,
    });

  if (winner === 'left') {
    builder.addDoodle({ kind: 'crown', size: 74, x: 130, y: 138, rotation: -10 }).addDoodle({
      kind: (rightDelta ?? 0) < -10 ? 'clown-nose' : 'tears',
      size: (rightDelta ?? 0) < -10 ? 46 : 92,
      x: 376,
      y: (rightDelta ?? 0) < -10 ? 222 : 236,
      rotation: 5,
    });
    if (absMargin >= 8) {
      builder.addDoodle({ kind: 'laser-eyes', size: 108, x: 144, y: 202, rotation: -5 });
    }
  } else if (winner === 'right') {
    builder.addDoodle({ kind: 'crown', size: 74, x: 382, y: 138, rotation: 10 }).addDoodle({
      kind: (leftDelta ?? 0) < -10 ? 'clown-nose' : 'tears',
      size: (leftDelta ?? 0) < -10 ? 46 : 92,
      x: 136,
      y: (leftDelta ?? 0) < -10 ? 222 : 236,
      rotation: -5,
    });
    if (absMargin >= 8) {
      builder.addDoodle({ kind: 'laser-eyes', size: 108, x: 384, y: 202, rotation: 5 });
    }
  } else {
    builder.addDoodle({ kind: 'bolt', size: 64, x: 256, y: 144, rotation: 0 });
  }

  builder
    .addPrice({
      sourceId: leftId,
      currencyMode: leftMcap && leftMcap > 0 ? 'mcap' : 'usd',
      size: 'sm',
      label: leftTicker,
      x: 136,
      y: 352,
      rotation: -2,
      scale: 0.92,
    })
    .addPrice({
      sourceId: rightId,
      currencyMode: rightMcap && rightMcap > 0 ? 'mcap' : 'usd',
      size: 'sm',
      label: rightTicker,
      x: 376,
      y: 352,
      rotation: 2,
      scale: 0.92,
    })
    .addDelta({ sourceId: leftId, timeframe: '24h', x: 136, y: 410, rotation: -3, scale: 0.86 })
    .addDelta({ sourceId: rightId, timeframe: '24h', x: 376, y: 410, rotation: 3, scale: 0.86 });

  return {
    winner,
    headline,
    margin24h,
    flipLabel,
    flipMultiple,
    left,
    right,
    leftSource,
    rightSource,
    spec: builder.build(),
  };
}

/**
 * Generates a dedicated looping MCAP Milestone + Chart Flex animated sticker.
 */
export function generateMcapMilestoneSticker(
  target: MemecoinTarget,
  customTargetUsd?: number,
  customImageUrl?: string,
): MemecoinMilestoneResult {
  const ticker = getMemecoinTicker(target);
  const milestone = computeMcapMilestone(getMemecoinMcap(target), customTargetUsd);
  const sourceSpec = getMemecoinSourceSpec(target);
  const hasSparkline = target.kind === 'coin' && target.sparkline7d.length >= 2;

  const builder = createSticker({
    title: `${ticker} — ${milestone.targetLabel} Milestone`,
    layout: 'freeform',
  });
  const srcId = attachTargetSource(builder, target);

  builder
    .shell({
      shape: 'freeform',
      palette: 'candy-pop',
      finish: 'holo',
      animation: 'holo-shine',
      borderWidth: 14,
    })
    .addCaption({
      text: milestone.headline,
      font: 'bubbly',
      size: 33,
      color: '#FFD43B',
      x: 256,
      y: 78,
      rotation: -2,
    })
    .addAssetImage({
      sourceId: srcId,
      mask: 'circle',
      size: 132,
      customImageUrl,
      x: 158,
      y: 204,
      rotation: -5,
    })
    .addDoodle({ kind: 'crown', size: 72, x: 152, y: 130, rotation: -10 })
    .addDoodle({ kind: 'rocket', size: 74, x: 386, y: 154, rotation: 16 })
    .addStamp({ text: ticker, tone: 'berry', x: 330, y: 176, rotation: 4 })
    .addDelta({ sourceId: srcId, timeframe: '24h', x: 336, y: 234, rotation: -3 })
    .addMcapMilestone({
      sourceId: srcId,
      customTargetUsd,
      x: 256,
      y: 318,
      rotation: 0,
    });

  if (hasSparkline) {
    builder.addSparkline({
      sourceId: srcId,
      fillArea: true,
      showDot: true,
      height: 54,
      x: 256,
      y: 410,
      rotation: 0,
    });
  } else {
    builder.addPrice({
      sourceId: srcId,
      currencyMode: 'usd',
      size: 'sm',
      label: 'LIVE PRICE',
      x: 256,
      y: 408,
      rotation: 0,
    });
  }

  return {
    token: target,
    sourceSpec,
    milestone,
    spec: builder.build(),
  };
}
