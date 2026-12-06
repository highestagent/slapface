import { createSticker } from './builder.js';
import type { ResolvedNftData, StickerSpec } from './schema.js';

export type AutoMoodTier = 'mega-pump' | 'green' | 'crab' | 'dip' | 'rekt';

export interface AutoMoodMeta {
  tier: AutoMoodTier;
  label: string;
  emoji: string;
  badgeColor: string;
  headline: string;
}

export interface AutoMoodResult {
  mood: AutoMoodMeta;
  change24h: number | null;
  nft: ResolvedNftData;
  spec: StickerSpec;
}

export interface FloorBattleResult {
  winner: 'left' | 'right' | 'tie';
  headline: string;
  margin24h: number | null;
  left: ResolvedNftData;
  right: ResolvedNftData;
  spec: StickerSpec;
}

export interface HotVsMatchup {
  label: string;
  leftId: string;
  rightId: string;
}

export const HOT_VS_MATCHUPS: HotVsMatchup[] = [
  { label: 'Pudgy vs BAYC', leftId: 'pudgy-penguins', rightId: 'bored-ape-yacht-club' },
  { label: 'Punks vs BAYC', leftId: 'cryptopunks', rightId: 'bored-ape-yacht-club' },
  { label: 'Mad Lads vs Pudgy', leftId: 'mad-lads', rightId: 'pudgy-penguins' },
  { label: 'Milady vs Azuki', leftId: 'milady-maker', rightId: 'azuki' },
];

export function classifyMarketMood(change24h: number | null): AutoMoodMeta {
  if (change24h !== null && change24h >= 10) {
    return {
      tier: 'mega-pump',
      label: 'VALHALLA PUMP',
      emoji: '🚀',
      badgeColor: '#16A34A',
      headline: 'TO VALHALLA!!',
    };
  }
  if (change24h !== null && change24h >= 1.5) {
    return {
      tier: 'green',
      label: 'SWEEP MODE',
      emoji: '👑',
      badgeColor: '#22C55E',
      headline: 'SWEEP IT!',
    };
  }
  if (change24h === null || change24h > -4) {
    return {
      tier: 'crab',
      label: 'CRAB WATCH',
      emoji: '🦀',
      badgeColor: '#38BDF8',
      headline: 'WEN FLOOR?',
    };
  }
  if (change24h > -15) {
    return {
      tier: 'dip',
      label: 'COPE MODE',
      emoji: '🥲',
      badgeColor: '#FF5C93',
      headline: "I'M FINE",
    };
  }
  return {
    tier: 'rekt',
    label: 'REKT ALERT',
    emoji: '🤡',
    badgeColor: '#EF4444',
    headline: 'COOKED!!',
  };
}

/**
 * Market-Reactive Auto-Mood ("Vibe Sync") Sticker Generator.
 * Reads live CoinGecko 24h floor price change and automatically outfits the NFT
 * with matching reaction props, finish, palette, and animation preset.
 */
export function generateAutoMoodSticker(nft: ResolvedNftData): AutoMoodResult {
  const mood = classifyMarketMood(nft.floorChange24hUsd);
  const srcId = `nft:${nft.id}`;
  const shortName = nft.name.slice(0, 24);

  const builder = createSticker({
    title: `${shortName} — ${mood.label}`,
    layout: 'freeform',
  }).useNft(nft.id);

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
          text: mood.headline,
          font: 'bubbly',
          size: 36,
          color: '#FFD43B',
          x: 256,
          y: 88,
          rotation: -4,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'squircle',
          size: 162,
          x: 252,
          y: 238,
          rotation: -3,
        })
        .addDoodle({ kind: 'laser-eyes', size: 142, x: 266, y: 222, rotation: -3 })
        .addDoodle({ kind: 'rocket', size: 84, x: 382, y: 158, rotation: 16 })
        .addDoodle({ kind: 'money-wings', size: 86, x: 124, y: 170, rotation: -14 })
        .addStamp({ text: 'PUMPING', tone: 'emerald', x: 382, y: 312, rotation: 9 })
        .addDelta({ sourceId: srcId, timeframe: '24h', x: 132, y: 320, rotation: -8 })
        .addPrice({
          sourceId: srcId,
          currencyMode: 'native',
          size: 'md',
          label: 'LIVE FLOOR',
          x: 256,
          y: 386,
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
          text: mood.headline,
          font: 'bubbly',
          size: 38,
          color: '#22C55E',
          x: 256,
          y: 90,
          rotation: -3,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'squircle',
          size: 162,
          x: 252,
          y: 242,
          rotation: -2,
        })
        .addDoodle({ kind: 'crown', size: 88, x: 244, y: 146, rotation: -8 })
        .addDoodle({ kind: 'shades', size: 108, x: 252, y: 222, rotation: -2 })
        .addDoodle({ kind: 'sparkles', size: 74, x: 380, y: 172, rotation: 12 })
        .addDelta({ sourceId: srcId, timeframe: '24h', x: 374, y: 324, rotation: 8 })
        .addPrice({
          sourceId: srcId,
          currencyMode: 'native',
          size: 'md',
          label: 'LIVE FLOOR',
          x: 256,
          y: 386,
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
          text: mood.headline,
          font: 'bubbly',
          size: 36,
          color: '#38BDF8',
          x: 256,
          y: 92,
          rotation: 3,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'squircle',
          size: 158,
          x: 256,
          y: 240,
          rotation: 2,
        })
        .addDoodle({ kind: 'question', size: 88, x: 374, y: 164, rotation: 10 })
        .addDoodle({ kind: 'sweat', size: 64, x: 150, y: 186, rotation: -12 })
        .addStamp({ text: 'CRABBING', tone: 'sky', x: 374, y: 322, rotation: -6 })
        .addPrice({
          sourceId: srcId,
          currencyMode: 'native',
          size: 'md',
          label: 'LIVE FLOOR',
          x: 256,
          y: 386,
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
          text: mood.headline,
          font: 'bubbly',
          size: 38,
          color: '#38BDF8',
          x: 256,
          y: 92,
          rotation: 4,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'squircle',
          size: 160,
          x: 254,
          y: 240,
          rotation: 3,
        })
        .addDoodle({ kind: 'tears', size: 120, x: 254, y: 262, rotation: 3 })
        .addDoodle({ kind: 'sweat', size: 62, x: 362, y: 170, rotation: 10 })
        .addDelta({ sourceId: srcId, timeframe: '24h', x: 374, y: 324, rotation: -7 })
        .addStamp({ text: 'HOLDING', tone: 'berry', x: 132, y: 318, rotation: -10 })
        .addPrice({
          sourceId: srcId,
          currencyMode: 'native',
          size: 'md',
          label: 'FLOOR',
          x: 256,
          y: 386,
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
          text: mood.headline,
          font: 'bubbly',
          size: 40,
          color: '#FF3B3B',
          x: 256,
          y: 90,
          rotation: -5,
        })
        .addAssetImage({
          sourceId: srcId,
          mask: 'squircle',
          size: 160,
          x: 254,
          y: 238,
          rotation: 4,
        })
        .addDoodle({ kind: 'tears', size: 120, x: 254, y: 258, rotation: 4 })
        .addDoodle({ kind: 'clown-nose', size: 58, x: 254, y: 246, rotation: 0 })
        .addDoodle({ kind: 'anger', size: 68, x: 364, y: 166, rotation: 12 })
        .addStamp({ text: 'REKT', tone: 'coral', x: 132, y: 318, rotation: -11 })
        .addDelta({ sourceId: srcId, timeframe: '24h', x: 374, y: 324, rotation: 7 })
        .addPrice({
          sourceId: srcId,
          currencyMode: 'native',
          size: 'md',
          label: 'FLOOR',
          x: 256,
          y: 386,
          rotation: -2,
        });
      break;
  }

  return {
    mood,
    change24h: nft.floorChange24hUsd,
    nft,
    spec: builder.build(),
  };
}

/**
 * Collection-vs-Collection "Floor Battle" VS Sticker Generator.
 * Compares live 24h floor performance (falling back to USD floor) and automatically crowns
 * today's winner while roasting the loser with reaction props.
 */
export function generateFloorBattleSticker(
  left: ResolvedNftData,
  right: ResolvedNftData,
): FloorBattleResult {
  const leftId = `nft:${left.id}`;
  const rightId = `nft:${right.id}`;

  const leftDelta = left.floorChange24hUsd;
  const rightDelta = right.floorChange24hUsd;

  let winner: 'left' | 'right' | 'tie' = 'tie';
  let margin24h: number | null = null;

  if (leftDelta !== null && rightDelta !== null) {
    margin24h = Number((leftDelta - rightDelta).toFixed(2));
    if (Math.abs(margin24h) < 0.25) winner = 'tie';
    else winner = margin24h > 0 ? 'left' : 'right';
  } else if (left.floorPriceUsd !== null && right.floorPriceUsd !== null) {
    if (left.floorPriceUsd > right.floorPriceUsd) winner = 'left';
    else if (right.floorPriceUsd > left.floorPriceUsd) winner = 'right';
  }

  const absMargin = margin24h !== null ? Math.abs(margin24h) : 0;
  const headline =
    winner === 'tie'
      ? 'DEAD HEAT!!'
      : absMargin >= 10
        ? 'MOGGED!!'
        : absMargin >= 3
          ? 'FLIPPED!'
          : 'FLOOR WAR!';

  const pickLabel = (nft: ResolvedNftData): string => {
    const sym = nft.symbol.trim();
    if (sym && sym.toUpperCase() !== 'NFT' && sym.length <= 7 && /^[a-zA-Z0-9$]+$/.test(sym)) {
      return sym.toUpperCase();
    }
    return (nft.name.split(' ')[0]?.slice(0, 10) || 'NFT').toUpperCase();
  };
  const leftShort = pickLabel(left);
  const rightShort = pickLabel(right);

  const builder = createSticker({
    title: `${leftShort} vs ${rightShort}`,
    layout: 'freeform',
  })
    .useNft(left.id)
    .useNft(right.id)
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
      y: 86,
      rotation: -2,
    })
    // Challenger A (Left)
    .addAssetImage({
      sourceId: leftId,
      mask: 'squircle',
      size: 134,
      x: 138,
      y: 224,
      rotation: -5,
    })
    // Challenger B (Right)
    .addAssetImage({
      sourceId: rightId,
      mask: 'squircle',
      size: 134,
      x: 374,
      y: 224,
      rotation: 5,
    })
    // Center VS badge
    .addStamp({
      text: 'VS',
      tone: 'berry',
      x: 256,
      y: 224,
      rotation: -8,
      scale: 1.15,
    });

  // Crown the winner & roast the loser!
  if (winner === 'left') {
    builder
      .addDoodle({ kind: 'crown', size: 78, x: 132, y: 144, rotation: -10 })
      .addStamp({ text: 'WIN!', tone: 'emerald', x: 106, y: 292, rotation: -10, scale: 0.88 })
      .addDoodle({
        kind: (rightDelta ?? 0) < -10 ? 'clown-nose' : 'tears',
        size: (rightDelta ?? 0) < -10 ? 48 : 96,
        x: 374,
        y: (rightDelta ?? 0) < -10 ? 232 : 246,
        rotation: 5,
      })
      .addStamp({ text: 'COOKED', tone: 'coral', x: 404, y: 292, rotation: 9, scale: 0.84 });
    if (absMargin >= 8) {
      builder.addDoodle({ kind: 'laser-eyes', size: 112, x: 146, y: 212, rotation: -5 });
    }
  } else if (winner === 'right') {
    builder
      .addDoodle({ kind: 'crown', size: 78, x: 380, y: 144, rotation: 10 })
      .addStamp({ text: 'WIN!', tone: 'emerald', x: 406, y: 292, rotation: 10, scale: 0.88 })
      .addDoodle({
        kind: (leftDelta ?? 0) < -10 ? 'clown-nose' : 'tears',
        size: (leftDelta ?? 0) < -10 ? 48 : 96,
        x: 138,
        y: (leftDelta ?? 0) < -10 ? 232 : 246,
        rotation: -5,
      })
      .addStamp({ text: 'COOKED', tone: 'coral', x: 108, y: 292, rotation: -9, scale: 0.84 });
    if (absMargin >= 8) {
      builder.addDoodle({ kind: 'laser-eyes', size: 112, x: 384, y: 212, rotation: 5 });
    }
  } else {
    builder
      .addDoodle({ kind: 'bolt', size: 70, x: 256, y: 152, rotation: 0 })
      .addDoodle({ kind: 'sparkles', size: 68, x: 256, y: 294, rotation: 8 });
  }

  // Live floor prices + 24h deltas for both challengers
  builder
    .addPrice({
      sourceId: leftId,
      currencyMode: 'native',
      size: 'sm',
      label: leftShort.toUpperCase(),
      x: 138,
      y: 356,
      rotation: -2,
      scale: 0.9,
    })
    .addPrice({
      sourceId: rightId,
      currencyMode: 'native',
      size: 'sm',
      label: rightShort.toUpperCase(),
      x: 374,
      y: 356,
      rotation: 2,
      scale: 0.9,
    })
    .addDelta({ sourceId: leftId, timeframe: '24h', x: 138, y: 412, rotation: -3, scale: 0.86 })
    .addDelta({ sourceId: rightId, timeframe: '24h', x: 374, y: 412, rotation: 3, scale: 0.86 });

  return {
    winner,
    headline,
    margin24h,
    left,
    right,
    spec: builder.build(),
  };
}
