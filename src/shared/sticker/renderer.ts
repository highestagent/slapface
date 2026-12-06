import { renderDoodleInnerSvg } from './doodles.js';
import {
  escapeXml,
  formatCompactCurrency,
  formatCompactNumber,
  formatSentimentLabel,
  formatSignedPercent,
  formatSplitPrice,
  truncateText,
} from './format.js';
import { computeMcapMilestone, type McapMilestoneInfo } from './memecoin.js';
import { STAMP_TONES, STICKER_PALETTES, type StickerPalette } from './palettes.js';
import type {
  ResolvedSourceData,
  ResolvedSourceMap,
  StatMetric,
  StickerLayer,
  StickerShape,
  StickerSpec,
} from './schema.js';

export interface RenderStickerOptions {
  /** Output viewport width & height in px (canonical design coordinate space is always 512x512). */
  size?: number;
  /** Optional safe-area & die-cut bleed guides for the interactive studio preview. */
  includeGuides?: boolean;
  /** Optional base URL prefix for proxying remote CoinGecko images in browser preview. */
  imageProxyPrefix?: string;
}

export interface LayerBounds {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
  rotation: number;
}

interface ShellGeometry {
  pathD: string;
  innerX: number;
  innerY: number;
  innerW: number;
  innerH: number;
  centerAlign: boolean;
  stampTopRight: { x: number; y: number };
  stampBottomRight: { x: number; y: number };
  attributionY: number;
  isTicket?: boolean;
  isCircle?: boolean;
  isFreeform?: boolean;
}

const FONT_BUBBLY = "'Fredoka', 'Nunito', 'Plus Jakarta Sans', sans-serif";
const FONT_SANS = "'Nunito', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
const FONT_DISPLAY = "'Space Grotesk', 'Fredoka', sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";
const INK_STROKE = '#23202A';

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const cr = Math.min(r, w / 2, h / 2);
  return [
    `M ${x + cr} ${y}`,
    `H ${x + w - cr}`,
    `A ${cr} ${cr} 0 0 1 ${x + w} ${y + cr}`,
    `V ${y + h - cr}`,
    `A ${cr} ${cr} 0 0 1 ${x + w - cr} ${y + h}`,
    `H ${x + cr}`,
    `A ${cr} ${cr} 0 0 1 ${x} ${y + h - cr}`,
    `V ${y + cr}`,
    `A ${cr} ${cr} 0 0 1 ${x + cr} ${y}`,
    'Z',
  ].join(' ');
}

function buildScallopedPath(cx: number, cy: number, radius: number, bumps = 14): string {
  const pts: string[] = [];
  const steps = bumps * 6;
  for (let i = 0; i <= steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    const wave = Math.sin(theta * bumps) * 9.5;
    const r = radius + wave;
    const px = cx + Math.cos(theta) * r;
    const py = cy + Math.sin(theta) * r;
    pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  return `${pts.join(' ')} Z`;
}

function buildStarburstPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  spikes = 16,
): string {
  const pts: string[] = [];
  const total = spikes * 2;
  for (let i = 0; i < total; i += 1) {
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  return `${pts.join(' ')} Z`;
}

function buildCloudPuffPath(): string {
  return [
    'M 134 398',
    'C 82 398 54 358 60 308',
    'C 38 272 48 214 86 188',
    'C 84 128 134 78 196 86',
    'C 226 52 292 52 322 86',
    'C 384 78 432 128 428 188',
    'C 466 216 474 274 452 310',
    'C 458 360 426 398 374 398',
    'C 340 424 288 426 256 408',
    'C 224 426 170 424 134 398',
    'Z',
  ].join(' ');
}

function buildHeartPath(): string {
  return 'M 256 446 C 148 370 54 288 54 190 C 54 114 114 66 178 66 C 218 66 244 92 256 122 C 268 92 294 66 334 66 C 398 66 458 114 458 190 C 458 288 364 370 256 446 Z';
}

function getShellGeometry(shape: StickerShape): ShellGeometry {
  switch (shape) {
    case 'freeform':
      return {
        pathD: roundedRectPath(44, 44, 424, 424, 48),
        innerX: 56,
        innerY: 56,
        innerW: 400,
        innerH: 400,
        centerAlign: true,
        stampTopRight: { x: 404, y: 100 },
        stampBottomRight: { x: 404, y: 404 },
        attributionY: 468,
        isFreeform: true,
      };
    case 'cloud-puff':
      return {
        pathD: buildCloudPuffPath(),
        innerX: 98,
        innerY: 112,
        innerW: 316,
        innerH: 274,
        centerAlign: true,
        stampTopRight: { x: 396, y: 120 },
        stampBottomRight: { x: 392, y: 372 },
        attributionY: 402,
      };
    case 'scalloped-seal':
      return {
        pathD: buildScallopedPath(256, 256, 190, 14),
        innerX: 106,
        innerY: 106,
        innerW: 300,
        innerH: 294,
        centerAlign: true,
        stampTopRight: { x: 384, y: 122 },
        stampBottomRight: { x: 384, y: 384 },
        attributionY: 422,
        isCircle: true,
      };
    case 'starburst':
      return {
        pathD: buildStarburstPath(256, 256, 206, 174, 16),
        innerX: 110,
        innerY: 110,
        innerW: 292,
        innerH: 286,
        centerAlign: true,
        stampTopRight: { x: 384, y: 126 },
        stampBottomRight: { x: 384, y: 384 },
        attributionY: 416,
      };
    case 'heart':
      return {
        pathD: buildHeartPath(),
        innerX: 114,
        innerY: 128,
        innerW: 284,
        innerH: 256,
        centerAlign: true,
        stampTopRight: { x: 378, y: 132 },
        stampBottomRight: { x: 360, y: 350 },
        attributionY: 398,
      };
    case 'squircle':
      return {
        pathD: roundedRectPath(64, 64, 384, 384, 84),
        innerX: 96,
        innerY: 96,
        innerW: 320,
        innerH: 312,
        centerAlign: false,
        stampTopRight: { x: 408, y: 102 },
        stampBottomRight: { x: 404, y: 406 },
        attributionY: 428,
      };
    case 'circle-seal': {
      const cx = 256;
      const cy = 256;
      const r = 194;
      const pathD = `M ${cx} ${cy - r} A ${r} ${r} 0 1 0 ${cx} ${cy + r} A ${r} ${r} 0 1 0 ${cx} ${cy - r} Z`;
      return {
        pathD,
        innerX: 112,
        innerY: 108,
        innerW: 288,
        innerH: 286,
        centerAlign: true,
        stampTopRight: { x: 382, y: 122 },
        stampBottomRight: { x: 382, y: 382 },
        attributionY: 424,
        isCircle: true,
      };
    }
    case 'pill':
      return {
        pathD: roundedRectPath(42, 114, 428, 284, 142),
        innerX: 98,
        innerY: 142,
        innerW: 316,
        innerH: 222,
        centerAlign: true,
        stampTopRight: { x: 410, y: 152 },
        stampBottomRight: { x: 410, y: 356 },
        attributionY: 380,
      };
    case 'ticket-stub': {
      const x = 54;
      const y = 72;
      const w = 404;
      const h = 368;
      const r = 34;
      const notchR = 22;
      const midY = y + h / 2;
      const pathD = [
        `M ${x + r} ${y}`,
        `H ${x + w - r}`,
        `A ${r} ${r} 0 0 1 ${x + w} ${y + r}`,
        `V ${midY - notchR}`,
        `A ${notchR} ${notchR} 0 0 0 ${x + w} ${midY + notchR}`,
        `V ${y + h - r}`,
        `A ${r} ${r} 0 0 1 ${x + w - r} ${y + h}`,
        `H ${x + r}`,
        `A ${r} ${r} 0 0 1 ${x} ${y + h - r}`,
        `V ${midY + notchR}`,
        `A ${notchR} ${notchR} 0 0 0 ${x} ${midY - notchR}`,
        `V ${y + r}`,
        `A ${r} ${r} 0 0 1 ${x + r} ${y}`,
        'Z',
      ].join(' ');
      return {
        pathD,
        innerX: 90,
        innerY: 102,
        innerW: 332,
        innerH: 304,
        centerAlign: false,
        stampTopRight: { x: 414, y: 106 },
        stampBottomRight: { x: 414, y: 404 },
        attributionY: 422,
        isTicket: true,
      };
    }
    case 'speech-bubble': {
      const x = 54;
      const y = 56;
      const w = 404;
      const h = 348;
      const r = 46;
      const pathD = [
        `M ${x + r} ${y}`,
        `H ${x + w - r}`,
        `A ${r} ${r} 0 0 1 ${x + w} ${y + r}`,
        `V ${y + h - r}`,
        `A ${r} ${r} 0 0 1 ${x + w - r} ${y + h}`,
        `H ${x + 138}`,
        `C ${x + 116} ${y + h + 26} ${x + 92} ${y + h + 46} ${x + 68} ${y + h + 50}`,
        `C ${x + 76} ${y + h + 28} ${x + 82} ${y + h + 14} ${x + 82} ${y + h}`,
        `H ${x + r}`,
        `A ${r} ${r} 0 0 1 ${x} ${y + h - r}`,
        `V ${y + r}`,
        `A ${r} ${r} 0 0 1 ${x + r} ${y}`,
        'Z',
      ].join(' ');
      return {
        pathD,
        innerX: 86,
        innerY: 86,
        innerW: 340,
        innerH: 286,
        centerAlign: false,
        stampTopRight: { x: 414, y: 92 },
        stampBottomRight: { x: 414, y: 372 },
        attributionY: 386,
      };
    }
    case 'die-cut-card':
    default:
      return {
        pathD: roundedRectPath(54, 62, 404, 388, 46),
        innerX: 86,
        innerY: 94,
        innerW: 340,
        innerH: 318,
        centerAlign: false,
        stampTopRight: { x: 416, y: 96 },
        stampBottomRight: { x: 416, y: 412 },
        attributionY: 432,
      };
  }
}

function resolveImageHref(url: string | null | undefined, proxyPrefix?: string): string | null {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  if (proxyPrefix) {
    return `${proxyPrefix}${encodeURIComponent(url)}`;
  }
  return url;
}

function getSourceImage(
  source: ResolvedSourceData | undefined,
  variant: 'logo' | 'banner',
): { url: string | null; fallbackLetters: string } {
  if (!source) return { url: null, fallbackLetters: 'CG' };
  switch (source.kind) {
    case 'coin':
      return {
        url: source.imageUrl,
        fallbackLetters: source.symbol.slice(0, 3).toUpperCase(),
      };
    case 'nft':
      return {
        url: variant === 'banner' ? (source.bannerUrl ?? source.imageUrl) : source.imageUrl,
        fallbackLetters: (source.symbol || source.name).slice(0, 3).toUpperCase(),
      };
    case 'onchain':
      return {
        url: source.imageUrl,
        fallbackLetters: source.symbol.slice(0, 3).toUpperCase(),
      };
    case 'trending':
      return {
        url: source.items[0]?.imageUrl ?? null,
        fallbackLetters: 'HOT',
      };
    case 'global':
      return { url: null, fallbackLetters: 'GLB' };
  }
}

function getSourceIdentity(source: ResolvedSourceData | undefined): {
  name: string;
  symbol: string;
  rank: number | null;
  chainOrType: string | null;
} {
  if (!source) {
    return { name: 'CoinGecko', symbol: 'GECKO', rank: null, chainOrType: null };
  }
  switch (source.kind) {
    case 'coin':
      return {
        name: source.name,
        symbol: source.symbol.toUpperCase(),
        rank: source.marketCapRank,
        chainOrType: null,
      };
    case 'nft':
      return {
        name: source.name,
        symbol: source.symbol ? source.symbol.toUpperCase() : 'NFT',
        rank: source.marketCapRank,
        chainOrType: source.platform.toUpperCase(),
      };
    case 'onchain':
      return {
        name: source.name,
        symbol: source.symbol.toUpperCase(),
        rank: null,
        chainOrType: source.network.toUpperCase(),
      };
    case 'trending':
      return {
        name: source.category === 'nfts' ? 'Trending NFTs' : 'Trending Coins',
        symbol: '24H',
        rank: null,
        chainOrType: 'HOT',
      };
    case 'global':
      return {
        name: 'Global Crypto',
        symbol: 'ALL',
        rank: null,
        chainOrType: 'PULSE',
      };
  }
}

function getSourceMarketCap(source: ResolvedSourceData | undefined): number | null {
  if (!source) return null;
  switch (source.kind) {
    case 'coin':
      return source.marketCap;
    case 'onchain':
      return source.marketCapUsd;
    case 'nft':
      return source.marketCapUsd;
    case 'global':
      return source.totalMarketCapUsd;
    case 'trending':
      return null;
  }
}

function getSourcePrice(
  source: ResolvedSourceData | undefined,
  currencyMode: 'usd' | 'native' | 'mcap',
): {
  value: number | null;
  currency: string;
  isNativeCrypto: boolean;
  compactText?: string;
  defaultLabel?: string;
} {
  if (!source) return { value: null, currency: 'usd', isNativeCrypto: false };
  if (currencyMode === 'mcap') {
    const mcap = getSourceMarketCap(source);
    return {
      value: mcap,
      currency: 'usd',
      isNativeCrypto: false,
      compactText: mcap !== null ? formatCompactCurrency(mcap, 'usd') : '—',
      defaultLabel: 'MCAP',
    };
  }
  switch (source.kind) {
    case 'coin':
      return {
        value: source.currentPrice,
        currency: source.vsCurrency,
        isNativeCrypto: false,
      };
    case 'nft':
      if (currencyMode === 'native' && source.floorPriceNative !== null) {
        return {
          value: source.floorPriceNative,
          currency: source.nativeCurrencySymbol || 'ETH',
          isNativeCrypto: true,
          defaultLabel: 'FLOOR',
        };
      }
      return {
        value: source.floorPriceUsd,
        currency: 'usd',
        isNativeCrypto: false,
        defaultLabel: 'FLOOR USD',
      };
    case 'onchain':
      return {
        value: source.priceUsd,
        currency: 'usd',
        isNativeCrypto: false,
      };
    case 'global':
      return {
        value: source.totalMarketCapUsd,
        currency: 'usd',
        isNativeCrypto: false,
        defaultLabel: 'GLOBAL CAP',
      };
    case 'trending':
      return { value: null, currency: 'usd', isNativeCrypto: false };
  }
}

function getSourceDelta(
  source: ResolvedSourceData | undefined,
  timeframe: '24h' | '7d',
): number | null {
  if (!source) return null;
  switch (source.kind) {
    case 'coin':
      return timeframe === '7d'
        ? (source.priceChange7d ?? source.priceChange24h)
        : source.priceChange24h;
    case 'nft':
      return timeframe === '7d'
        ? (source.floorChange7dUsd ?? source.floorChange24hUsd)
        : source.floorChange24hUsd;
    case 'global':
      return source.marketCapChange24hUsd;
    case 'onchain':
      return source.priceChange24h;
    case 'trending':
      return source.items[0]?.change24h ?? null;
  }
}

function resolveStatMetric(
  source: ResolvedSourceData | undefined,
  metric: StatMetric,
): { label: string; value: string; accent?: 'positive' | 'negative' | 'accent' } {
  if (!source) return { label: metric.toUpperCase(), value: '—' };

  switch (metric) {
    case 'market_cap':
      if (source.kind === 'coin') {
        return {
          label: 'MKT CAP',
          value: formatCompactCurrency(source.marketCap, source.vsCurrency),
        };
      }
      if (source.kind === 'nft') {
        return { label: 'MKT CAP', value: formatCompactCurrency(source.marketCapUsd, 'usd') };
      }
      if (source.kind === 'global') {
        return {
          label: 'TOTAL CAP',
          value: formatCompactCurrency(source.totalMarketCapUsd, 'usd'),
        };
      }
      if (source.kind === 'onchain') {
        return { label: 'MKT CAP', value: formatCompactCurrency(source.marketCapUsd, 'usd') };
      }
      return { label: 'MKT CAP', value: '—' };

    case 'volume_24h':
      if (source.kind === 'coin') {
        return {
          label: '24H VOL',
          value: formatCompactCurrency(source.volume24h, source.vsCurrency),
        };
      }
      if (source.kind === 'nft') {
        return { label: '24H VOL', value: formatCompactCurrency(source.volume24hUsd, 'usd') };
      }
      if (source.kind === 'global') {
        return { label: '24H VOL', value: formatCompactCurrency(source.totalVolume24hUsd, 'usd') };
      }
      if (source.kind === 'onchain') {
        return { label: '24H VOL', value: formatCompactCurrency(source.volume24hUsd, 'usd') };
      }
      return { label: '24H VOL', value: '—' };

    case 'rank': {
      const rank = source.kind === 'coin' || source.kind === 'nft' ? source.marketCapRank : null;
      return { label: 'RANK', value: rank ? `#${rank}` : '—' };
    }

    case 'ath_change':
      if (source.kind === 'coin' && source.athChangePercentage !== null) {
        return {
          label: 'FROM ATH',
          value: formatSignedPercent(source.athChangePercentage),
          accent: source.athChangePercentage >= 0 ? 'positive' : 'negative',
        };
      }
      return { label: 'FROM ATH', value: '—' };

    case 'holders':
      if (source.kind === 'nft') {
        return { label: 'HOLDERS', value: formatCompactNumber(source.uniqueAddresses) };
      }
      return { label: 'HOLDERS', value: '—' };

    case 'supply':
      if (source.kind === 'coin') {
        return { label: 'SUPPLY', value: formatCompactNumber(source.circulatingSupply) };
      }
      if (source.kind === 'nft') {
        return { label: 'SUPPLY', value: formatCompactNumber(source.totalSupply) };
      }
      return { label: 'SUPPLY', value: '—' };

    case 'btc_dominance':
      if (source.kind === 'global' && source.btcDominance !== null) {
        return { label: 'BTC DOM', value: `${source.btcDominance.toFixed(1)}%` };
      }
      return { label: 'BTC DOM', value: '—' };

    case 'fear_greed':
      if (source.kind === 'global' && source.fearAndGreed) {
        const val = source.fearAndGreed.value;
        return {
          label: formatSentimentLabel(source.fearAndGreed.sentiment).toUpperCase(),
          value: `${val}/100`,
          accent: val >= 55 ? 'positive' : val <= 40 ? 'negative' : 'accent',
        };
      }
      return { label: 'FEAR & GREED', value: '—' };
  }
}

function renderAssetAvatar(
  x: number,
  y: number,
  size: number,
  mask: 'circle' | 'squircle' | 'rounded' | 'ring',
  href: string | null,
  fallbackLetters: string,
  rotation: number,
  clipId: string,
  palette: StickerPalette,
  accent: string,
  chunky = false,
): { defs: string; svg: string } {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const rx =
    mask === 'circle' || mask === 'ring'
      ? size / 2
      : mask === 'squircle'
        ? size * 0.28
        : size * 0.16;

  const defs = `<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" /></clipPath>`;
  const transform = rotation !== 0 ? ` transform="rotate(${rotation} ${cx} ${cy})"` : '';

  const ringMarkup =
    mask === 'ring'
      ? `<circle cx="${cx}" cy="${cy}" r="${size / 2 + 6}" fill="none" stroke="${accent}" stroke-width="3.5" stroke-dasharray="8 6" stroke-linecap="round" />`
      : '';

  const imageMarkup = href
    ? `<image href="${escapeXml(href)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`
    : `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" fill="${accent}" opacity="0.2" />
       <text x="${cx}" y="${cy + size * 0.12}" text-anchor="middle" font-family="${FONT_BUBBLY}" font-weight="700" font-size="${Math.round(size * 0.31)}" fill="${accent}">${escapeXml(fallbackLetters)}</text>`;

  const backingFill = href ? '#FFFFFF' : palette.surfaceChip;
  const strokeColor = chunky ? INK_STROKE : palette.borderHairline;
  const strokeW = chunky ? 3.5 : 1.5;

  const svg = `<g${transform}>
    ${ringMarkup}
    <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" fill="${backingFill}" />
    ${imageMarkup}
    <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" fill="none" stroke="${strokeColor}" stroke-width="${strokeW}" />
  </g>`;

  return { defs, svg };
}

function renderSparklineSvg(
  prices: number[],
  x: number,
  y: number,
  width: number,
  height: number,
  strokeColor: string,
  fillArea: boolean,
  showDot: boolean,
  strokeWidth: number,
  gradId: string,
  surfaceColor: string,
): { defs: string; svg: string } {
  const cleanPrices =
    prices.length >= 2 ? prices : [100, 102, 101, 104, 103.5, 106, 105.2, 108, 107.4, 110];

  const targetPoints = 32;
  const sampled: number[] = [];
  if (cleanPrices.length > targetPoints) {
    const step = (cleanPrices.length - 1) / (targetPoints - 1);
    for (let i = 0; i < targetPoints; i += 1) {
      const idx = Math.round(i * step);
      sampled.push(cleanPrices[idx] ?? cleanPrices[cleanPrices.length - 1] ?? 0);
    }
  } else {
    sampled.push(...cleanPrices);
  }

  const min = Math.min(...sampled);
  const max = Math.max(...sampled);
  const span = max - min || 1;
  const padY = 9;
  const plotH = Math.max(12, height - padY * 2);

  const coords = sampled.map((val, index) => {
    const px = x + (index / Math.max(1, sampled.length - 1)) * width;
    const py = y + padY + (1 - (val - min) / span) * plotH;
    return { x: Number(px.toFixed(1)), y: Number(py.toFixed(1)) };
  });

  const lineD = coords
    .map((pt, i) => (i === 0 ? `M ${pt.x} ${pt.y}` : `L ${pt.x} ${pt.y}`))
    .join(' ');
  const first = coords[0] ?? { x, y: y + height };
  const last = coords[coords.length - 1] ?? { x: x + width, y: y + height };
  const areaD = `${lineD} L ${last.x} ${y + height} L ${first.x} ${y + height} Z`;

  const defs = `<linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.32" />
    <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0.02" />
  </linearGradient>`;

  const dotMarkup = showDot
    ? `<circle cx="${last.x}" cy="${last.y}" r="7.5" fill="${strokeColor}" opacity="0.28" />
       <circle cx="${last.x}" cy="${last.y}" r="4.5" fill="${surfaceColor}" stroke="${strokeColor}" stroke-width="2.6" />`
    : '';

  const svg = `<g>
    ${fillArea ? `<path d="${areaD}" fill="url(#${gradId})" />` : ''}
    <path d="${lineD}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />
    ${dotMarkup}
  </g>`;

  return { defs, svg };
}

function renderStampBadge(
  text: string,
  tone: keyof typeof STAMP_TONES,
  variant: 'solid' | 'outline',
  rotation: number,
  cx: number,
  cy: number,
  surface: string,
): string {
  const paletteTone = STAMP_TONES[tone];
  const label = truncateText(text.toUpperCase(), 20);
  const pillW = Math.max(68, label.length * 10.2 + 28);
  const pillH = 34;
  const rx = 17;
  const fill = variant === 'solid' ? paletteTone.bg : surface;
  const textFill = variant === 'solid' ? paletteTone.fg : paletteTone.bg;
  const stroke = paletteTone.border;

  return `<g transform="translate(${cx} ${cy}) rotate(${rotation})">
    <rect x="${-pillW / 2}" y="${-pillH / 2}" width="${pillW}" height="${pillH}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="3" />
    <text x="0" y="5" text-anchor="middle" font-family="${FONT_BUBBLY}" font-weight="700" font-size="14" letter-spacing="0.05em" fill="${textFill}">${escapeXml(label)}</text>
  </g>`;
}

function renderMcapMilestoneSvg(
  w: number,
  h: number,
  milestone: McapMilestoneInfo,
  style: 'bar' | 'badge',
  palette: StickerPalette,
): string {
  const halfW = w / 2;
  const halfH = h / 2;
  const fillCol = milestone.reached || milestone.progressPct >= 75 ? '#22C55E' : '#FFD43B';

  if (style === 'badge') {
    const label = milestone.reached
      ? `${milestone.targetLabel} SMASHED!`
      : `${milestone.currentLabel} → ${milestone.targetLabel}`;
    return `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="${h / 2}" fill="${fillCol}" stroke="${INK_STROKE}" stroke-width="3.2" />
      <text x="0" y="6" text-anchor="middle" font-family="${FONT_BUBBLY}" font-weight="700" font-size="18" fill="${INK_STROKE}">${escapeXml(label)}</text>`;
  }

  const barX = -halfW + 14;
  const barY = 6;
  const barW = w - 28;
  const barH = 18;
  const fillW = Math.max(18, Math.round((barW * milestone.progressPct) / 100));
  const rightText = milestone.reached
    ? `${milestone.targetLabel} HIT!`
    : `GOAL ${milestone.targetLabel}`;

  return `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="20" fill="${palette.surface}" stroke="${INK_STROKE}" stroke-width="3.4" />
    <text x="${barX}" y="-9" font-family="${FONT_MONO}" font-weight="700" font-size="14" fill="${palette.inkPrimary}">${escapeXml(milestone.currentLabel)} MCAP</text>
    <text x="${halfW - 14}" y="-9" text-anchor="end" font-family="${FONT_BUBBLY}" font-weight="700" font-size="13.5" fill="${palette.accent}">${escapeXml(rightText)}</text>
    <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="9" fill="${palette.surfaceElevated}" stroke="${INK_STROKE}" stroke-width="2.4" />
    <rect x="${barX + 1.5}" y="${barY + 1.5}" width="${Math.max(14, fillW - 3)}" height="${barH - 3}" rx="7.5" fill="${fillCol}" />
    <text x="${barX + barW - 8}" y="${barY + 13}" text-anchor="end" font-family="${FONT_MONO}" font-weight="700" font-size="10.5" fill="${INK_STROKE}">${milestone.progressPct}%</text>`;
}

/**
 * Computes the canonical 512x512 bounding box for any layer in freeform mode,
 * enabling interactive drag, resize, and rotate overlays in the Studio.
 */
export function getFreeformLayerBox(
  layer: StickerLayer,
  resolvedSources: ResolvedSourceMap,
): LayerBounds {
  const x = layer.x ?? 256;
  const y = layer.y ?? 256;
  const scale = layer.scale ?? 1;
  const rotation = layer.rotation ?? 0;

  let width = 160;
  let height = 64;

  switch (layer.type) {
    case 'asset-image':
      width = layer.variant === 'banner' ? 280 : layer.size;
      height = layer.variant === 'banner' ? 84 : layer.size;
      break;
    case 'identity': {
      const idMeta = getSourceIdentity(resolvedSources[layer.sourceId]);
      width = Math.min(310, Math.max(152, idMeta.name.length * 12 + 76));
      height = 52;
      break;
    }
    case 'price': {
      const priceData = getSourcePrice(resolvedSources[layer.sourceId], layer.currencyMode);
      const fullStr =
        priceData.compactText ??
        (() => {
          const split = formatSplitPrice(
            priceData.value,
            priceData.currency,
            priceData.isNativeCrypto,
          );
          return `${split.whole}${split.fraction}${split.suffix}`;
        })();
      const fs = layer.size === 'lg' ? 34 : layer.size === 'md' ? 26 : 20;
      width = Math.min(340, Math.max(128, fullStr.length * (fs * 0.62) + 46));
      height =
        (layer.size === 'lg' ? 66 : layer.size === 'md' ? 54 : 44) +
        (layer.label || priceData.defaultLabel ? 14 : 0);
      break;
    }
    case 'delta':
      width = 128;
      height = 40;
      break;
    case 'sparkline':
      width = 276;
      height = layer.height + 24;
      break;
    case 'stats':
      width = Math.min(340, layer.metrics.length * 112 + (layer.metrics.length - 1) * 8);
      height = 64;
      break;
    case 'trending-strip':
      width = 304;
      height = layer.maxItems * 46 + 14;
      break;
    case 'caption': {
      const textVal = truncateText(layer.text, 44);
      width = Math.min(370, Math.max(96, textVal.length * (layer.size * 0.62) + 34));
      height = layer.size + (layer.pill ? 24 : 18);
      break;
    }
    case 'stamp': {
      const label = truncateText(layer.text.toUpperCase(), 20);
      width = Math.max(72, label.length * 10.2 + 30);
      height = 38;
      break;
    }
    case 'doodle':
      width = layer.size;
      height = layer.size;
      break;
    case 'mcap-milestone':
      width = layer.style === 'badge' ? 248 : 288;
      height = layer.style === 'badge' ? 44 : 68;
      break;
  }

  return { id: layer.id, x, y, width, height, scale, rotation };
}

function renderFreeformLayer(
  layer: StickerLayer,
  resolvedSources: ResolvedSourceMap,
  palette: StickerPalette,
  clipCounterRef: { n: number },
  defs: string[],
  proxyPrefix?: string,
): string {
  const box = getFreeformLayerBox(layer, resolvedSources);
  const w = box.width;
  const h = box.height;
  const halfW = w / 2;
  const halfH = h / 2;

  let inner = '';

  switch (layer.type) {
    case 'asset-image': {
      const src = resolvedSources[layer.sourceId];
      const meta = getSourceImage(src, layer.variant);
      const href = layer.customImageUrl ?? resolveImageHref(meta.url, proxyPrefix);
      const clipId = `ff-clip-${clipCounterRef.n++}`;

      if (layer.variant === 'banner') {
        defs.push(
          `<clipPath id="${clipId}"><rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="20" /></clipPath>`,
        );
        inner = `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="20" fill="${palette.surfaceElevated}" />
          ${href ? `<image href="${escapeXml(href)}" x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />` : ''}
          <rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="20" fill="none" stroke="${INK_STROKE}" stroke-width="3.4" />`;
      } else {
        const avatar = renderAssetAvatar(
          -layer.size / 2,
          -layer.size / 2,
          layer.size,
          layer.mask,
          href,
          meta.fallbackLetters,
          0,
          clipId,
          palette,
          palette.accent,
          true,
        );
        defs.push(avatar.defs);
        inner = avatar.svg;
      }
      break;
    }

    case 'identity': {
      const meta = getSourceIdentity(resolvedSources[layer.sourceId]);
      const badgeParts = [
        layer.showSymbol ? meta.symbol : null,
        layer.showRank && meta.rank ? `#${meta.rank}` : null,
        layer.showChain && meta.chainOrType ? meta.chainOrType : null,
      ].filter(Boolean);
      const subText = badgeParts.join(' · ');
      inner = `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="${h / 2}" fill="${palette.surface}" stroke="${INK_STROKE}" stroke-width="3.2" />
        <text x="0" y="${subText ? -2 : 6}" text-anchor="middle" font-family="${FONT_BUBBLY}" font-weight="700" font-size="19" fill="${palette.inkPrimary}">${escapeXml(truncateText(meta.name, 18))}</text>
        ${subText ? `<text x="0" y="15" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="10.5" letter-spacing="0.06em" fill="${palette.accent}">${escapeXml(truncateText(subText, 22))}</text>` : ''}`;
      break;
    }

    case 'price': {
      const priceData = getSourcePrice(resolvedSources[layer.sourceId], layer.currencyMode);
      const labelText = layer.label ?? priceData.defaultLabel;
      const fs = layer.size === 'lg' ? 34 : layer.size === 'md' ? 26 : 20;
      const textY = labelText ? fs * 0.42 + 4 : fs * 0.35;
      const valueMarkup = priceData.compactText
        ? escapeXml(priceData.compactText)
        : (() => {
            const split = formatSplitPrice(
              priceData.value,
              priceData.currency,
              priceData.isNativeCrypto,
            );
            return `${escapeXml(split.whole)}<tspan fill="${layer.splitDecimals ? palette.inkMuted : palette.inkPrimary}" font-size="${Math.round(fs * (layer.splitDecimals ? 0.72 : 1))}">${escapeXml(split.fraction)}</tspan>${split.suffix ? `<tspan fill="${palette.inkSecondary}" font-size="${Math.round(fs * 0.56)}">${escapeXml(split.suffix)}</tspan>` : ''}`;
          })();

      inner = `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="${Math.min(26, h / 2)}" fill="${palette.surface}" stroke="${INK_STROKE}" stroke-width="3.4" />
        ${labelText ? `<text x="0" y="${-halfH + 17}" text-anchor="middle" font-family="${FONT_BUBBLY}" font-weight="700" font-size="11" letter-spacing="0.08em" fill="${palette.accent}">${escapeXml(labelText.toUpperCase())}</text>` : ''}
        <text x="0" y="${textY}" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="${fs}" letter-spacing="-0.03em" fill="${palette.inkPrimary}">${valueMarkup}</text>`;
      break;
    }

    case 'delta': {
      const deltaVal = getSourceDelta(resolvedSources[layer.sourceId], layer.timeframe);
      const isPos = (deltaVal ?? 0) >= 0;
      const text = `${formatSignedPercent(deltaVal)} ${isPos ? '▲' : '▼'}`;
      const bg = isPos ? '#22C55E' : '#FF5C77';
      const fg = '#FFFFFF';
      if (layer.style === 'inline') {
        inner = `<text x="0" y="6" text-anchor="middle" font-family="${FONT_BUBBLY}" font-weight="700" font-size="22" stroke="${INK_STROKE}" stroke-width="5" paint-order="stroke" fill="${bg}">${escapeXml(text)}</text>`;
      } else {
        inner = `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="${h / 2}" fill="${bg}" stroke="${INK_STROKE}" stroke-width="3.2" />
          <text x="0" y="5.5" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="14" fill="${fg}">${escapeXml(text)}</text>`;
      }
      break;
    }

    case 'sparkline': {
      const src = resolvedSources[layer.sourceId];
      const prices = src?.kind === 'coin' ? src.sparkline7d : [];
      const trendUp =
        prices.length >= 2
          ? (prices[prices.length - 1] ?? 0) >= (prices[0] ?? 0)
          : (getSourceDelta(src, '24h') ?? 0) >= 0;
      const strokeColor = trendUp ? '#16B864' : '#FF5C77';
      const gradId = `ff-spark-${clipCounterRef.n++}`;
      const spark = renderSparklineSvg(
        prices,
        -halfW + 14,
        -halfH + 10,
        w - 28,
        h - 20,
        strokeColor,
        layer.fillArea,
        layer.showDot,
        layer.strokeWidth,
        gradId,
        palette.surface,
      );
      defs.push(spark.defs);
      inner = `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="22" fill="${palette.surface}" stroke="${INK_STROKE}" stroke-width="3.2" />
        ${spark.svg}`;
      break;
    }

    case 'stats': {
      const src = resolvedSources[layer.sourceId];
      const count = layer.metrics.length;
      const gap = 8;
      const cellW = (w - gap * (count - 1)) / count;
      const cells = layer.metrics.map((metric, idx) => {
        const cellX = -halfW + idx * (cellW + gap);
        const resolved = resolveStatMetric(src, metric);
        const valColor =
          resolved.accent === 'positive'
            ? palette.positive
            : resolved.accent === 'negative'
              ? palette.negative
              : resolved.accent === 'accent'
                ? palette.accent
                : palette.inkPrimary;
        return `<g>
          <rect x="${cellX}" y="${-halfH}" width="${cellW}" height="${h}" rx="18" fill="${palette.surface}" stroke="${INK_STROKE}" stroke-width="3" />
          <text x="${cellX + cellW / 2}" y="${-halfH + 22}" text-anchor="middle" font-family="${FONT_BUBBLY}" font-weight="700" font-size="10" letter-spacing="0.06em" fill="${palette.inkMuted}">${escapeXml(truncateText(resolved.label, 12))}</text>
          <text x="${cellX + cellW / 2}" y="${-halfH + 45}" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="${count === 3 ? 13.5 : 15.5}" fill="${valColor}">${escapeXml(resolved.value)}</text>
        </g>`;
      });
      inner = cells.join('');
      break;
    }

    case 'trending-strip': {
      const src = resolvedSources[layer.sourceId];
      const items = src?.kind === 'trending' ? src.items.slice(0, layer.maxItems) : [];
      const rows =
        items.length === 0
          ? `<text x="0" y="4" text-anchor="middle" font-family="${FONT_SANS}" font-weight="700" font-size="14" fill="${palette.inkMuted}">Loading trending…</text>`
          : items
              .map((item, idx) => {
                const rowY = -halfH + 7 + idx * 44;
                const isPos = (item.change24h ?? 0) >= 0;
                const deltaColor = isPos ? palette.positive : palette.negative;
                const href = resolveImageHref(item.imageUrl, proxyPrefix);
                const itemClip = `ff-trend-${clipCounterRef.n++}`;
                const avatar = renderAssetAvatar(
                  -halfW + 12,
                  rowY + 5,
                  28,
                  'circle',
                  href,
                  item.symbol.slice(0, 2).toUpperCase(),
                  0,
                  itemClip,
                  palette,
                  palette.accent,
                  true,
                );
                defs.push(avatar.defs);
                return `<g>
                  <rect x="${-halfW + 4}" y="${rowY}" width="${w - 8}" height="38" rx="14" fill="${palette.surfaceElevated}" stroke="${INK_STROKE}" stroke-width="2.4" />
                  ${avatar.svg}
                  <text x="${-halfW + 48}" y="${rowY + 24}" font-family="${FONT_BUBBLY}" font-weight="700" font-size="15" fill="${palette.inkPrimary}">#${idx + 1} ${escapeXml(truncateText(item.name, 13))}</text>
                  <text x="${halfW - 14}" y="${rowY + 17}" text-anchor="end" font-family="${FONT_MONO}" font-weight="700" font-size="11.5" fill="${palette.inkPrimary}">${escapeXml(truncateText(item.priceLabel, 11))}</text>
                  <text x="${halfW - 14}" y="${rowY + 31}" text-anchor="end" font-family="${FONT_MONO}" font-weight="700" font-size="10.5" fill="${deltaColor}">${escapeXml(formatSignedPercent(item.change24h))}</text>
                </g>`;
              })
              .join('');
      inner = `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="22" fill="${palette.surface}" stroke="${INK_STROKE}" stroke-width="3.2" />${rows}`;
      break;
    }

    case 'caption': {
      const family =
        layer.font === 'bubbly'
          ? FONT_BUBBLY
          : layer.font === 'display'
            ? FONT_DISPLAY
            : layer.font === 'mono'
              ? FONT_MONO
              : FONT_SANS;
      const textVal = truncateText(layer.text, 44);
      const fillCol = layer.color ?? palette.accent;
      if (layer.pill) {
        inner = `<rect x="${-halfW}" y="${-halfH}" width="${w}" height="${h}" rx="${h / 2}" fill="${fillCol}" stroke="${INK_STROKE}" stroke-width="3.4" />
          <text x="0" y="${layer.size * 0.34}" text-anchor="middle" font-family="${family}" font-weight="700" font-size="${layer.size}" fill="#FFFFFF">${escapeXml(textVal)}</text>`;
      } else {
        // Bubbly chunky sticker lettering with crisp dark outer outline!
        inner = `<text x="0" y="${layer.size * 0.34}" text-anchor="middle" font-family="${family}" font-weight="700" font-size="${layer.size}" stroke="${INK_STROKE}" stroke-width="7" stroke-linejoin="round" paint-order="stroke" fill="${fillCol}">${escapeXml(textVal)}</text>`;
      }
      break;
    }

    case 'stamp': {
      inner = renderStampBadge(layer.text, layer.tone, layer.variant, 0, 0, 0, palette.surface);
      break;
    }

    case 'doodle': {
      const unitScale = layer.size / 100;
      inner = `<g transform="scale(${unitScale.toFixed(3)})">${renderDoodleInnerSvg(layer.kind, layer.color)}</g>`;
      break;
    }

    case 'mcap-milestone': {
      const mcap = getSourceMarketCap(resolvedSources[layer.sourceId]);
      const milestone = computeMcapMilestone(mcap, layer.customTargetUsd);
      inner = renderMcapMilestoneSvg(w, h, milestone, layer.style, palette);
      break;
    }
  }

  return `<g data-layer-id="${escapeXml(layer.id)}" transform="translate(${box.x.toFixed(1)} ${box.y.toFixed(1)}) rotate(${box.rotation.toFixed(1)}) scale(${box.scale.toFixed(3)})">${inner}</g>`;
}

type FlowBlock =
  | { kind: 'single'; layer: StickerLayer }
  | {
      kind: 'avatar-identity';
      image: Extract<StickerLayer, { type: 'asset-image' }>;
      identity: Extract<StickerLayer, { type: 'identity' }>;
    }
  | {
      kind: 'dual-avatars';
      images: Array<Extract<StickerLayer, { type: 'asset-image' }>>;
    }
  | {
      kind: 'price-delta';
      price: Extract<StickerLayer, { type: 'price' }>;
      delta: Extract<StickerLayer, { type: 'delta' }>;
    };

function groupFlowLayers(layers: StickerLayer[], centerAlign: boolean): FlowBlock[] {
  const blocks: FlowBlock[] = [];
  let i = 0;

  while (i < layers.length) {
    const current = layers[i];
    const next = layers[i + 1];
    if (!current) break;

    if (
      !centerAlign &&
      current.type === 'asset-image' &&
      current.variant === 'logo' &&
      next?.type === 'identity'
    ) {
      blocks.push({ kind: 'avatar-identity', image: current, identity: next });
      i += 2;
      continue;
    }

    if (
      current.type === 'asset-image' &&
      current.variant === 'logo' &&
      next?.type === 'asset-image' &&
      next.variant === 'logo'
    ) {
      const images: Array<Extract<StickerLayer, { type: 'asset-image' }>> = [current, next];
      i += 2;
      while (
        i < layers.length &&
        images.length < 3 &&
        layers[i]?.type === 'asset-image' &&
        (layers[i] as Extract<StickerLayer, { type: 'asset-image' }>).variant === 'logo'
      ) {
        images.push(layers[i] as Extract<StickerLayer, { type: 'asset-image' }>);
        i += 1;
      }
      blocks.push({ kind: 'dual-avatars', images });
      continue;
    }

    if (!centerAlign && current.type === 'price' && next?.type === 'delta') {
      blocks.push({ kind: 'price-delta', price: current, delta: next });
      i += 2;
      continue;
    }

    blocks.push({ kind: 'single', layer: current });
    i += 1;
  }

  return blocks;
}

function measureBlockHeight(block: FlowBlock): number {
  switch (block.kind) {
    case 'avatar-identity':
      return Math.max(block.image.size, 52);
    case 'dual-avatars':
      return Math.max(...block.images.map((img) => img.size));
    case 'price-delta': {
      const base = block.price.size === 'lg' ? 50 : block.price.size === 'md' ? 40 : 32;
      return base + (block.price.label ? 16 : 0);
    }
    case 'single': {
      const l = block.layer;
      switch (l.type) {
        case 'asset-image':
          return l.variant === 'banner' ? 76 : l.size;
        case 'identity':
          return 44;
        case 'price': {
          const base = l.size === 'lg' ? 50 : l.size === 'md' ? 40 : 32;
          return base + (l.label ? 16 : 0);
        }
        case 'delta':
          return 30;
        case 'sparkline':
          return l.height;
        case 'stats':
          return 58;
        case 'trending-strip':
          return l.maxItems * 44 + 8;
        case 'caption':
          return l.pill ? l.size + 22 : l.size + 10;
        case 'stamp':
          return 36;
        case 'doodle':
          return l.size;
        case 'mcap-milestone':
          return l.style === 'badge' ? 44 : 68;
      }
    }
  }
}

export function renderStickerSvg(
  spec: StickerSpec,
  resolvedSources: ResolvedSourceMap,
  options: RenderStickerOptions = {},
): string {
  const outputSize = options.size ?? 512;
  const includeGuides = options.includeGuides ?? false;
  const proxyPrefix = options.imageProxyPrefix;

  const basePalette = STICKER_PALETTES[spec.shell.palette];
  const palette: StickerPalette = {
    ...basePalette,
    surface: spec.shell.backgroundOverride ?? basePalette.surface,
    accent: spec.shell.accentOverride ?? basePalette.accent,
  };

  const geom = getShellGeometry(spec.shell.shape);
  const finish = spec.shell.finish;
  const borderWidth = spec.shell.borderWidth;
  const defs: string[] = [];

  if (finish === 'outline') {
    defs.push(`<filter id="sticker-shadow" x="-22%" y="-22%" width="148%" height="150%">
      <feDropShadow dx="6" dy="7" stdDeviation="0" flood-color="#23202A" flood-opacity="0.92" />
    </filter>`);
  } else if (finish === 'matte') {
    defs.push(`<filter id="sticker-shadow" x="-22%" y="-22%" width="148%" height="150%">
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#23202A" flood-opacity="0.16" />
    </filter>`);
  } else {
    defs.push(`<filter id="sticker-shadow" x="-24%" y="-24%" width="152%" height="154%">
      <feDropShadow dx="0" dy="14" stdDeviation="13" flood-color="#23202A" flood-opacity="0.2" />
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#23202A" flood-opacity="0.14" />
    </filter>`);
  }

  // Silky-smooth organic die-cut contour filter for freeform sticker clusters!
  const dilateRadius = Math.max(4, Math.min(18, Math.round(borderWidth * 0.88)));
  const freeformContourColor =
    finish === 'holo' ? '#E9D5FF' : finish === 'matte' ? '#FFFDF7' : '#FFFFFF';
  const comicOuterRing =
    finish === 'outline'
      ? `<feMorphology in="smooth" operator="dilate" radius="3.5" result="inkRaw"/>
         <feFlood flood-color="#23202A" result="inkColor"/>
         <feComposite in="inkColor" in2="inkRaw" operator="in" result="inkRing"/>`
      : '';
  defs.push(`<filter id="freeform-diecut" x="-25%" y="-25%" width="150%" height="150%">
    <feMorphology in="SourceAlpha" operator="dilate" radius="${dilateRadius}" result="dilated"/>
    <feGaussianBlur in="dilated" stdDeviation="3.4" result="blurred"/>
    <feColorMatrix in="blurred" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" result="smooth"/>
    <feFlood flood-color="${freeformContourColor}" result="contourColor"/>
    <feComposite in="contourColor" in2="smooth" operator="in" result="whiteBorder"/>
    ${comicOuterRing}
    <feDropShadow dx="${finish === 'outline' ? 5 : 0}" dy="${finish === 'outline' ? 6 : 10}" stdDeviation="${finish === 'outline' ? 0 : 10}" flood-color="#23202A" flood-opacity="${finish === 'outline' ? 0.85 : 0.22}" in="${finish === 'outline' ? 'inkRing' : 'whiteBorder'}" result="shadowed"/>
    <feMerge>
      <feMergeNode in="shadowed"/>
      ${finish === 'outline' ? '<feMergeNode in="whiteBorder"/>' : ''}
      <feMergeNode in="SourceGraphic"/>
    </feMerge>
  </filter>`);

  defs.push(`<clipPath id="shell-clip"><path d="${geom.pathD}" /></clipPath>`);

  if (finish === 'gloss') {
    defs.push(`<linearGradient id="gloss-sheen" x1="0.15" y1="0" x2="0.85" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.46" />
      <stop offset="34%" stop-color="#FFFFFF" stop-opacity="0.14" />
      <stop offset="36%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
    </linearGradient>`);
  }

  if (finish === 'holo') {
    defs.push(`<linearGradient id="holo-border" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#A7F3D0" />
      <stop offset="28%" stop-color="#93C5FD" />
      <stop offset="56%" stop-color="#DDD6FE" />
      <stop offset="80%" stop-color="#FBCFE8" />
      <stop offset="100%" stop-color="#FDE68A" />
    </linearGradient>`);
    defs.push(`<linearGradient id="holo-sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#34D399" stop-opacity="0.2" />
      <stop offset="35%" stop-color="#60A5FA" stop-opacity="0.14" />
      <stop offset="65%" stop-color="#C084FC" stop-opacity="0.2" />
      <stop offset="100%" stop-color="#FDE047" stop-opacity="0.18" />
    </linearGradient>`);
  }

  if (palette.isDark) {
    defs.push(`<pattern id="dot-matrix" width="14" height="14" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.9" fill="#FFFFFF" opacity="0.08" />
    </pattern>`);
  }

  const guidesMarkup = includeGuides
    ? `<g opacity="0.88" pointer-events="none">
        <rect x="18" y="18" width="476" height="476" rx="18" fill="none" stroke="#2563EB" stroke-width="1.5" stroke-dasharray="6 5" />
        <text x="28" y="36" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" fill="#2563EB">SAFE 512×512</text>
        ${!geom.isFreeform ? `<path d="${geom.pathD}" fill="none" stroke="#FF5C93" stroke-width="1.6" stroke-dasharray="5 4" />` : ''}
        <text x="484" y="488" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" fill="#FF5C93">DIE-CUT SAFE</text>
      </g>`
    : '';

  const attributionMarkup = spec.shell.showAttribution
    ? geom.isFreeform
      ? `<g opacity="0.92">
          <rect x="176" y="455" width="160" height="20" rx="10" fill="#FFFFFF" stroke="${INK_STROKE}" stroke-width="1.8" />
          <text x="256" y="468.5" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="9" letter-spacing="0.06em" fill="${INK_STROKE}">POWERED BY COINGECKO</text>
        </g>`
      : `<text x="256" y="${geom.attributionY}" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="9.5" letter-spacing="0.08em" fill="${palette.inkMuted}" opacity="0.82">POWERED BY COINGECKO</text>`
    : '';

  // FREEFORM DRAG-AND-DROP CANVAS RENDERING
  if (spec.layout === 'freeform') {
    const clipCounterRef = { n: 1 };
    const visibleLayers = spec.layers.filter((l) => l.visible);
    const renderedLayers = visibleLayers.map((layer) =>
      renderFreeformLayer(layer, resolvedSources, palette, clipCounterRef, defs, proxyPrefix),
    );

    if (geom.isFreeform) {
      const holoTag =
        finish === 'holo'
          ? `<rect x="0" y="0" width="512" height="512" fill="url(#holo-sheen)" opacity="0.45" style="mix-blend-mode: screen;" pointer-events="none" />`
          : '';
      const freeformFilterAttr =
        borderWidth > 0 ? ' filter="url(#freeform-diecut)"' : ' filter="url(#sticker-shadow)"';
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${outputSize}" height="${outputSize}" viewBox="0 0 512 512" role="img" aria-label="${escapeXml(spec.title)}">
  <defs>
    ${defs.join('\n    ')}
  </defs>
  <g${freeformFilterAttr}>
    ${renderedLayers.join('\n    ')}
  </g>
  ${holoTag}
  ${attributionMarkup}
  ${guidesMarkup}
</svg>`;
    }

    const dieCutStroke =
      finish === 'holo'
        ? 'url(#holo-border)'
        : finish === 'outline'
          ? '#FFFFFF'
          : finish === 'matte'
            ? '#FFFDF7'
            : palette.dieCutBorder;

    const outlineInkRing =
      finish === 'outline'
        ? `<path d="${geom.pathD}" fill="none" stroke="${INK_STROKE}" stroke-width="${borderWidth * 2 + 7}" stroke-linejoin="round" />`
        : '';

    const dieCutOuterPath =
      borderWidth > 0
        ? `<path d="${geom.pathD}" fill="${dieCutStroke}" stroke="${dieCutStroke}" stroke-width="${borderWidth * 2}" stroke-linejoin="round" />`
        : '';

    const finishOverlay =
      finish === 'gloss'
        ? `<path d="M 32 32 L 480 32 L 480 280 L 32 165 Z" fill="url(#gloss-sheen)" clip-path="url(#shell-clip)" pointer-events="none" />`
        : finish === 'holo'
          ? `<rect x="0" y="0" width="512" height="512" fill="url(#holo-sheen)" clip-path="url(#shell-clip)" pointer-events="none" />`
          : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${outputSize}" height="${outputSize}" viewBox="0 0 512 512" role="img" aria-label="${escapeXml(spec.title)}">
  <defs>
    ${defs.join('\n    ')}
  </defs>
  <g filter="url(#sticker-shadow)">
    ${outlineInkRing}
    ${dieCutOuterPath}
    <path d="${geom.pathD}" fill="${palette.surface}" />
    ${palette.isDark ? `<rect x="0" y="0" width="512" height="512" fill="url(#dot-matrix)" clip-path="url(#shell-clip)" />` : ''}
    <path d="${geom.pathD}" fill="none" stroke="${INK_STROKE}" stroke-width="3" stroke-linejoin="round" />
    ${geom.isTicket ? `<line x1="82" y1="256" x2="430" y2="256" stroke="${palette.borderHairline}" stroke-width="1.6" stroke-dasharray="6 6" opacity="0.55" />` : ''}
    <g>
      ${renderedLayers.join('\n      ')}
      ${attributionMarkup}
    </g>
  </g>
  ${finishOverlay}
  ${guidesMarkup}
</svg>`;
  }

  // STACKED AUTO-FLOW MODE (backward-compatible with stacked REST API specs)
  const visibleLayers = spec.layers.filter((l) => l.visible);
  const floatingStamps = visibleLayers.filter(
    (l): l is Extract<StickerLayer, { type: 'stamp' }> =>
      l.type === 'stamp' && l.placement !== 'inline',
  );
  const flowLayers = visibleLayers.filter((l) => !(l.type === 'stamp' && l.placement !== 'inline'));
  const blocks = groupFlowLayers(flowLayers, geom.centerAlign);

  const gap = blocks.length >= 5 ? 10 : 14;
  const rawHeights = blocks.map(measureBlockHeight);
  const totalRawHeight =
    rawHeights.reduce((acc, h) => acc + h, 0) + Math.max(0, blocks.length - 1) * gap;
  const availableH = geom.innerH - (spec.shell.showAttribution ? 16 : 0);
  const scale = totalRawHeight > availableH ? availableH / totalRawHeight : 1;
  const scaledHeight = totalRawHeight * scale;
  const startY = geom.innerY + Math.max(0, (availableH - scaledHeight) / 2);

  let cursorY = 0;
  let clipCounter = 1;
  const contentParts: string[] = [];

  for (let bIdx = 0; bIdx < blocks.length; bIdx += 1) {
    const block = blocks[bIdx];
    const blockH = rawHeights[bIdx] ?? 0;
    if (!block) continue;

    if (block.kind === 'avatar-identity') {
      const imgSource = resolvedSources[block.image.sourceId];
      const idSource = resolvedSources[block.identity.sourceId];
      const imgMeta = getSourceImage(imgSource, block.image.variant);
      const idMeta = getSourceIdentity(idSource);
      const href = block.image.customImageUrl ?? resolveImageHref(imgMeta.url, proxyPrefix);

      const avatarClipId = `avatar-clip-${clipCounter++}`;
      const avatar = renderAssetAvatar(
        0,
        cursorY + (blockH - block.image.size) / 2,
        block.image.size,
        block.image.mask,
        href,
        imgMeta.fallbackLetters,
        block.image.rotation,
        avatarClipId,
        palette,
        palette.accent,
      );
      defs.push(avatar.defs);
      contentParts.push(avatar.svg);

      const textX = block.image.size + 14;
      const midY = cursorY + blockH / 2;
      const maxTitleChars = floatingStamps.length > 0 ? 15 : 20;
      const displayName = truncateText(idMeta.name, maxTitleChars);

      const pills: string[] = [];
      let pillX = textX;
      if (block.identity.showSymbol) {
        const symW = Math.max(40, idMeta.symbol.length * 8.2 + 16);
        pills.push(`<rect x="${pillX}" y="${midY + 4}" width="${symW}" height="21" rx="7" fill="${palette.surfaceChip}" />
          <text x="${pillX + symW / 2}" y="${midY + 18}" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="11.5" fill="${palette.inkSecondary}">${escapeXml(idMeta.symbol)}</text>`);
        pillX += symW + 6;
      }
      if (block.identity.showRank && idMeta.rank) {
        const rankText = `#${idMeta.rank}`;
        const rankW = Math.max(34, rankText.length * 8 + 14);
        pills.push(`<rect x="${pillX}" y="${midY + 4}" width="${rankW}" height="21" rx="7" fill="${palette.positiveSoft}" />
          <text x="${pillX + rankW / 2}" y="${midY + 18}" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="11" fill="${palette.positive}">${escapeXml(rankText)}</text>`);
        pillX += rankW + 6;
      }
      if (block.identity.showChain && idMeta.chainOrType) {
        const chainText = truncateText(idMeta.chainOrType, 10);
        const chainW = Math.max(42, chainText.length * 7.6 + 14);
        pills.push(`<rect x="${pillX}" y="${midY + 4}" width="${chainW}" height="21" rx="7" fill="${palette.surfaceChip}" />
          <text x="${pillX + chainW / 2}" y="${midY + 18}" text-anchor="middle" font-family="${FONT_MONO}" font-weight="600" font-size="10.5" fill="${palette.inkMuted}">${escapeXml(chainText)}</text>`);
      }

      contentParts.push(`<g>
        <text x="${textX}" y="${midY - 2}" font-family="${FONT_DISPLAY}" font-weight="700" font-size="22" letter-spacing="-0.02em" fill="${palette.inkPrimary}">${escapeXml(displayName)}</text>
        ${pills.join('')}
      </g>`);
    } else if (block.kind === 'dual-avatars') {
      const overlap = 12;
      const totalW =
        block.images.reduce((sum, img) => sum + img.size, 0) -
        overlap * Math.max(0, block.images.length - 1);
      let imgX = geom.centerAlign ? (geom.innerW - totalW) / 2 : 0;

      for (const imgLayer of block.images) {
        const src = resolvedSources[imgLayer.sourceId];
        const meta = getSourceImage(src, imgLayer.variant);
        const href = imgLayer.customImageUrl ?? resolveImageHref(meta.url, proxyPrefix);
        const avatarClipId = `avatar-clip-${clipCounter++}`;
        const avatarY = cursorY + (blockH - imgLayer.size) / 2;

        const haloRx =
          imgLayer.mask === 'circle' || imgLayer.mask === 'ring'
            ? imgLayer.size / 2 + 4
            : imgLayer.size * 0.28 + 4;
        contentParts.push(
          `<rect x="${imgX - 3}" y="${avatarY - 3}" width="${imgLayer.size + 6}" height="${imgLayer.size + 6}" rx="${haloRx}" fill="${palette.surface}" />`,
        );

        const avatar = renderAssetAvatar(
          imgX,
          avatarY,
          imgLayer.size,
          imgLayer.mask,
          href,
          meta.fallbackLetters,
          imgLayer.rotation,
          avatarClipId,
          palette,
          palette.accent,
        );
        defs.push(avatar.defs);
        contentParts.push(avatar.svg);
        imgX += imgLayer.size - overlap;
      }

      if (!geom.centerAlign && block.images.length === 2) {
        const firstSrc = resolvedSources[block.images[0]!.sourceId];
        const secondSrc = resolvedSources[block.images[1]!.sourceId];
        const idA = getSourceIdentity(firstSrc);
        const idB = getSourceIdentity(secondSrc);
        const labelX = totalW + 16;
        const midY = cursorY + blockH / 2;
        contentParts.push(`<g>
          <text x="${labelX}" y="${midY - 3}" font-family="${FONT_DISPLAY}" font-weight="700" font-size="18" fill="${palette.inkPrimary}">${escapeXml(truncateText(`${idA.symbol} × ${idB.symbol}`, 18))}</text>
          <text x="${labelX}" y="${midY + 16}" font-family="${FONT_SANS}" font-weight="500" font-size="12" fill="${palette.inkMuted}">${escapeXml(truncateText(`${idA.name} / ${idB.name}`, 32))}</text>
        </g>`);
      }
    } else if (block.kind === 'price-delta') {
      const priceSource = resolvedSources[block.price.sourceId];
      const deltaSource = resolvedSources[block.delta.sourceId];
      const priceData = getSourcePrice(priceSource, block.price.currencyMode);
      const split = formatSplitPrice(priceData.value, priceData.currency, priceData.isNativeCrypto);
      const labelText = block.price.label ?? priceData.defaultLabel;
      const fontSize = block.price.size === 'lg' ? 40 : block.price.size === 'md' ? 32 : 24;
      const labelOffset = labelText ? 16 : 0;

      const deltaVal = getSourceDelta(deltaSource, block.delta.timeframe);
      const isPositive = (deltaVal ?? 0) >= 0;
      const deltaStr = `${formatSignedPercent(deltaVal)} ${isPositive ? '▲' : '▼'}`;
      const deltaColor = isPositive ? palette.positive : palette.negative;
      const deltaBg = isPositive ? palette.positiveSoft : palette.negativeSoft;
      const pillW = Math.max(78, deltaStr.length * 7.8 + 18);
      const pillX = geom.innerW - pillW;
      const priceY = cursorY + labelOffset + fontSize * 0.88;
      const priceValueMarkup = priceData.compactText
        ? escapeXml(priceData.compactText)
        : `${escapeXml(split.whole)}<tspan fill="${block.price.splitDecimals ? palette.inkMuted : palette.inkPrimary}" font-size="${Math.round(fontSize * (block.price.splitDecimals ? 0.72 : 1))}">${escapeXml(split.fraction)}</tspan>${split.suffix ? `<tspan fill="${palette.inkSecondary}" font-size="${Math.round(fontSize * 0.52)}">${escapeXml(split.suffix)}</tspan>` : ''}`;

      contentParts.push(`<g>
        ${labelText ? `<text x="0" y="${cursorY + 11}" font-family="${FONT_MONO}" font-weight="700" font-size="10.5" letter-spacing="0.09em" fill="${palette.inkMuted}">${escapeXml(labelText.toUpperCase())}</text>` : ''}
        <text x="0" y="${priceY}" font-family="${FONT_MONO}" font-weight="700" font-size="${fontSize}" letter-spacing="-0.03em" fill="${palette.inkPrimary}">${priceValueMarkup}</text>
        <rect x="${pillX}" y="${priceY - 24}" width="${pillW}" height="28" rx="14" fill="${deltaBg}" />
        <text x="${pillX + pillW / 2}" y="${priceY - 6}" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="12" fill="${deltaColor}">${escapeXml(deltaStr)}</text>
      </g>`);
    } else {
      const layer = block.layer;
      const centerX = geom.innerW / 2;

      switch (layer.type) {
        case 'asset-image': {
          const src = resolvedSources[layer.sourceId];
          const meta = getSourceImage(src, layer.variant);
          const href = layer.customImageUrl ?? resolveImageHref(meta.url, proxyPrefix);
          const avatarClipId = `avatar-clip-${clipCounter++}`;

          if (layer.variant === 'banner') {
            defs.push(
              `<clipPath id="${avatarClipId}"><rect x="0" y="${cursorY}" width="${geom.innerW}" height="74" rx="16" /></clipPath>`,
            );
            contentParts.push(`<g>
              <rect x="0" y="${cursorY}" width="${geom.innerW}" height="74" rx="16" fill="${palette.surfaceChip}" />
              ${href ? `<image href="${escapeXml(href)}" x="0" y="${cursorY}" width="${geom.innerW}" height="74" preserveAspectRatio="xMidYMid slice" clip-path="url(#${avatarClipId})" />` : ''}
              <rect x="0" y="${cursorY}" width="${geom.innerW}" height="74" rx="16" fill="none" stroke="${palette.borderHairline}" stroke-width="1.5" />
            </g>`);
          } else {
            const imgX = geom.centerAlign ? (geom.innerW - layer.size) / 2 : 0;
            const avatar = renderAssetAvatar(
              imgX,
              cursorY,
              layer.size,
              layer.mask,
              href,
              meta.fallbackLetters,
              layer.rotation,
              avatarClipId,
              palette,
              palette.accent,
            );
            defs.push(avatar.defs);
            contentParts.push(avatar.svg);
          }
          break;
        }

        case 'identity': {
          const src = resolvedSources[layer.sourceId];
          const meta = getSourceIdentity(src);
          const anchor = geom.centerAlign ? 'middle' : 'start';
          const textX = geom.centerAlign ? centerX : 0;
          const subtitleParts = [
            layer.showSymbol ? meta.symbol : null,
            layer.showRank && meta.rank ? `#${meta.rank}` : null,
            layer.showChain && meta.chainOrType ? meta.chainOrType : null,
          ].filter(Boolean);

          contentParts.push(`<g>
            <text x="${textX}" y="${cursorY + 21}" text-anchor="${anchor}" font-family="${FONT_DISPLAY}" font-weight="700" font-size="22" letter-spacing="-0.02em" fill="${palette.inkPrimary}">${escapeXml(truncateText(meta.name, 20))}</text>
            ${subtitleParts.length > 0 ? `<text x="${textX}" y="${cursorY + 39}" text-anchor="${anchor}" font-family="${FONT_MONO}" font-weight="600" font-size="12" letter-spacing="0.06em" fill="${palette.inkMuted}">${escapeXml(subtitleParts.join(' · '))}</text>` : ''}
          </g>`);
          break;
        }

        case 'price': {
          const src = resolvedSources[layer.sourceId];
          const priceData = getSourcePrice(src, layer.currencyMode);
          const split = formatSplitPrice(
            priceData.value,
            priceData.currency,
            priceData.isNativeCrypto,
          );
          const labelText = layer.label ?? priceData.defaultLabel;
          const fontSize = layer.size === 'lg' ? 40 : layer.size === 'md' ? 32 : 24;
          const labelOffset = labelText ? 16 : 0;
          const anchor = geom.centerAlign ? 'middle' : 'start';
          const textX = geom.centerAlign ? centerX : 0;
          const priceY = cursorY + labelOffset + fontSize * 0.88;
          const priceValueMarkup = priceData.compactText
            ? escapeXml(priceData.compactText)
            : `${escapeXml(split.whole)}<tspan fill="${layer.splitDecimals ? palette.inkMuted : palette.inkPrimary}" font-size="${Math.round(fontSize * (layer.splitDecimals ? 0.72 : 1))}">${escapeXml(split.fraction)}</tspan>${split.suffix ? `<tspan fill="${palette.inkSecondary}" font-size="${Math.round(fontSize * 0.52)}">${escapeXml(split.suffix)}</tspan>` : ''}`;

          contentParts.push(`<g>
            ${labelText ? `<text x="${textX}" y="${cursorY + 11}" text-anchor="${anchor}" font-family="${FONT_MONO}" font-weight="700" font-size="10.5" letter-spacing="0.09em" fill="${palette.inkMuted}">${escapeXml(labelText.toUpperCase())}</text>` : ''}
            <text x="${textX}" y="${priceY}" text-anchor="${anchor}" font-family="${FONT_MONO}" font-weight="700" font-size="${fontSize}" letter-spacing="-0.03em" fill="${palette.inkPrimary}">${priceValueMarkup}</text>
          </g>`);
          break;
        }

        case 'delta': {
          const src = resolvedSources[layer.sourceId];
          const deltaVal = getSourceDelta(src, layer.timeframe);
          const isPositive = (deltaVal ?? 0) >= 0;
          const text = `${formatSignedPercent(deltaVal)} ${isPositive ? '▲' : '▼'}  ${layer.timeframe.toUpperCase()}`;
          const fg = isPositive ? palette.positive : palette.negative;
          const bg = isPositive ? palette.positiveSoft : palette.negativeSoft;

          if (layer.style === 'pill') {
            const pillW = Math.max(106, text.length * 7.4 + 22);
            const pillX = geom.centerAlign ? (geom.innerW - pillW) / 2 : 0;
            contentParts.push(`<g>
              <rect x="${pillX}" y="${cursorY + 1}" width="${pillW}" height="28" rx="14" fill="${bg}" />
              <text x="${pillX + pillW / 2}" y="${cursorY + 19}" text-anchor="middle" font-family="${FONT_MONO}" font-weight="700" font-size="12" fill="${fg}">${escapeXml(text)}</text>
            </g>`);
          } else {
            const anchor = geom.centerAlign ? 'middle' : 'start';
            const textX = geom.centerAlign ? centerX : 0;
            contentParts.push(
              `<text x="${textX}" y="${cursorY + 20}" text-anchor="${anchor}" font-family="${FONT_MONO}" font-weight="700" font-size="14" fill="${fg}">${escapeXml(text)}</text>`,
            );
          }
          break;
        }

        case 'sparkline': {
          const src = resolvedSources[layer.sourceId];
          const prices = src?.kind === 'coin' ? src.sparkline7d : [];
          const trendUp =
            prices.length >= 2
              ? (prices[prices.length - 1] ?? 0) >= (prices[0] ?? 0)
              : (getSourceDelta(src, '24h') ?? 0) >= 0;
          const strokeColor = trendUp ? palette.positive : palette.negative;
          const gradId = `spark-grad-${clipCounter++}`;

          const spark = renderSparklineSvg(
            prices,
            0,
            cursorY,
            geom.innerW,
            layer.height,
            strokeColor,
            layer.fillArea,
            layer.showDot,
            layer.strokeWidth,
            gradId,
            palette.surface,
          );
          defs.push(spark.defs);
          contentParts.push(spark.svg);
          break;
        }

        case 'stats': {
          const src = resolvedSources[layer.sourceId];
          const count = layer.metrics.length;
          const cellGap = 10;
          const cellW = (geom.innerW - cellGap * (count - 1)) / count;

          const cells = layer.metrics.map((metric, idx) => {
            const cellX = idx * (cellW + cellGap);
            const resolved = resolveStatMetric(src, metric);
            const valColor =
              resolved.accent === 'positive'
                ? palette.positive
                : resolved.accent === 'negative'
                  ? palette.negative
                  : resolved.accent === 'accent'
                    ? palette.accent
                    : palette.inkPrimary;
            return `<g>
              <rect x="${cellX}" y="${cursorY}" width="${cellW}" height="56" rx="14" fill="${palette.surfaceElevated}" stroke="${palette.borderHairline}" stroke-width="1" />
              <text x="${cellX + 12}" y="${cursorY + 20}" font-family="${FONT_MONO}" font-weight="600" font-size="9.5" letter-spacing="0.08em" fill="${palette.inkMuted}">${escapeXml(truncateText(resolved.label, 14))}</text>
              <text x="${cellX + 12}" y="${cursorY + 42}" font-family="${FONT_MONO}" font-weight="700" font-size="${count === 3 ? 14 : 16}" fill="${valColor}">${escapeXml(resolved.value)}</text>
            </g>`;
          });

          contentParts.push(`<g>${cells.join('')}</g>`);
          break;
        }

        case 'trending-strip': {
          const src = resolvedSources[layer.sourceId];
          const items = src?.kind === 'trending' ? src.items.slice(0, layer.maxItems) : [];

          if (items.length === 0) {
            contentParts.push(
              `<text x="0" y="${cursorY + 24}" font-family="${FONT_SANS}" font-size="14" fill="${palette.inkMuted}">Loading trending assets…</text>`,
            );
          } else {
            const rows = items.map((item, idx) => {
              const rowY = cursorY + idx * 44;
              const isPos = (item.change24h ?? 0) >= 0;
              const deltaColor = isPos ? palette.positive : palette.negative;
              const href = resolveImageHref(item.imageUrl, proxyPrefix);
              const itemClipId = `trend-clip-${clipCounter++}`;
              const avatar = renderAssetAvatar(
                10,
                rowY + 6,
                28,
                'circle',
                href,
                item.symbol.slice(0, 2).toUpperCase(),
                0,
                itemClipId,
                palette,
                palette.accent,
              );
              defs.push(avatar.defs);

              return `<g>
                <rect x="0" y="${rowY}" width="${geom.innerW}" height="38" rx="12" fill="${palette.surfaceElevated}" stroke="${palette.borderHairline}" stroke-width="1" />
                ${avatar.svg}
                <text x="48" y="${rowY + 23}" font-family="${FONT_DISPLAY}" font-weight="700" font-size="14" fill="${palette.inkPrimary}">#${idx + 1} ${escapeXml(truncateText(item.name, 14))}</text>
                <text x="${geom.innerW - 12}" y="${rowY + 17}" text-anchor="end" font-family="${FONT_MONO}" font-weight="700" font-size="11.5" fill="${palette.inkPrimary}">${escapeXml(truncateText(item.priceLabel, 12))}</text>
                <text x="${geom.innerW - 12}" y="${rowY + 31}" text-anchor="end" font-family="${FONT_MONO}" font-weight="600" font-size="10.5" fill="${deltaColor}">${escapeXml(formatSignedPercent(item.change24h))}</text>
              </g>`;
            });
            contentParts.push(`<g>${rows.join('')}</g>`);
          }
          break;
        }

        case 'caption': {
          const family =
            layer.font === 'bubbly'
              ? FONT_BUBBLY
              : layer.font === 'display'
                ? FONT_DISPLAY
                : layer.font === 'mono'
                  ? FONT_MONO
                  : FONT_SANS;
          const effectiveAlign = geom.centerAlign ? 'center' : layer.align;
          const anchor =
            effectiveAlign === 'center' ? 'middle' : effectiveAlign === 'right' ? 'end' : 'start';
          const textX =
            effectiveAlign === 'center' ? centerX : effectiveAlign === 'right' ? geom.innerW : 0;
          const textVal = truncateText(layer.text, 44);
          const midY = cursorY + blockH / 2;
          const rotAttr =
            layer.rotation !== 0 ? ` transform="rotate(${layer.rotation} ${centerX} ${midY})"` : '';

          if (layer.pill) {
            const pillW = Math.min(
              geom.innerW,
              Math.max(92, textVal.length * layer.size * 0.62 + 28),
            );
            const pillH = layer.size + 16;
            const pillX =
              effectiveAlign === 'center'
                ? (geom.innerW - pillW) / 2
                : effectiveAlign === 'right'
                  ? geom.innerW - pillW
                  : 0;
            contentParts.push(`<g${rotAttr}>
              <rect x="${pillX}" y="${cursorY + 2}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="${palette.inkPrimary}" />
              <text x="${pillX + pillW / 2}" y="${cursorY + 2 + pillH / 2 + layer.size * 0.34}" text-anchor="middle" font-family="${family}" font-weight="700" font-size="${layer.size}" letter-spacing="0.02em" fill="${palette.surface}">${escapeXml(textVal)}</text>
            </g>`);
          } else {
            contentParts.push(`<g${rotAttr}>
              <text x="${textX}" y="${cursorY + layer.size * 0.95}" text-anchor="${anchor}" font-family="${family}" font-weight="700" font-size="${layer.size}" letter-spacing="-0.02em" fill="${layer.color ?? palette.inkPrimary}">${escapeXml(textVal)}</text>
            </g>`);
          }
          break;
        }

        case 'stamp': {
          const cx = geom.centerAlign ? centerX : 54;
          contentParts.push(
            renderStampBadge(
              layer.text,
              layer.tone,
              layer.variant,
              layer.rotation,
              cx,
              cursorY + 17,
              palette.surface,
            ),
          );
          break;
        }

        case 'doodle': {
          const unitScale = layer.size / 100;
          const cx = geom.centerAlign ? centerX : layer.size / 2;
          const cy = cursorY + layer.size / 2;
          contentParts.push(
            `<g transform="translate(${cx} ${cy}) rotate(${layer.rotation}) scale(${unitScale.toFixed(3)})">${renderDoodleInnerSvg(layer.kind, layer.color)}</g>`,
          );
          break;
        }

        case 'mcap-milestone': {
          const mcap = getSourceMarketCap(resolvedSources[layer.sourceId]);
          const milestone = computeMcapMilestone(mcap, layer.customTargetUsd);
          const mw = Math.min(geom.innerW, layer.style === 'badge' ? 248 : 288);
          const mh = layer.style === 'badge' ? 44 : 68;
          contentParts.push(
            `<g transform="translate(${centerX} ${cursorY + mh / 2})">${renderMcapMilestoneSvg(mw, mh, milestone, layer.style, palette)}</g>`,
          );
          break;
        }
      }
    }

    cursorY += blockH + gap;
  }

  const dieCutStroke =
    finish === 'holo'
      ? 'url(#holo-border)'
      : finish === 'outline'
        ? '#FFFFFF'
        : finish === 'matte'
          ? '#FAF9F5'
          : palette.dieCutBorder;

  const outlineInkRing =
    finish === 'outline'
      ? `<path d="${geom.pathD}" fill="none" stroke="${INK_STROKE}" stroke-width="${borderWidth * 2 + 6}" stroke-linejoin="round" />`
      : '';

  const dieCutOuterPath =
    borderWidth > 0
      ? `<path d="${geom.pathD}" fill="${dieCutStroke}" stroke="${dieCutStroke}" stroke-width="${borderWidth * 2}" stroke-linejoin="round" />`
      : '';

  const circleHairline = geom.isCircle
    ? `<circle cx="256" cy="256" r="180" fill="none" stroke="${palette.borderHairline}" stroke-width="1.2" stroke-dasharray="4 4" />`
    : '';

  const ticketPerforation = geom.isTicket
    ? `<line x1="82" y1="256" x2="430" y2="256" stroke="${palette.borderHairline}" stroke-width="1.2" stroke-dasharray="5 5" opacity="0.65" />`
    : '';

  const finishOverlay =
    finish === 'gloss'
      ? `<path d="M 32 32 L 480 32 L 480 280 L 32 165 Z" fill="url(#gloss-sheen)" clip-path="url(#shell-clip)" />`
      : finish === 'holo'
        ? `<rect x="0" y="0" width="512" height="512" fill="url(#holo-sheen)" clip-path="url(#shell-clip)" />`
        : '';

  const floatingStampMarkup = floatingStamps
    .map((stamp, idx) => {
      const anchor =
        stamp.placement === 'bottom-right' ? geom.stampBottomRight : geom.stampTopRight;
      return renderStampBadge(
        stamp.text,
        stamp.tone,
        stamp.variant,
        stamp.rotation,
        anchor.x - idx * 14,
        anchor.y + idx * 34,
        palette.surface,
      );
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outputSize}" height="${outputSize}" viewBox="0 0 512 512" role="img" aria-label="${escapeXml(spec.title)}">
  <defs>
    ${defs.join('\n    ')}
  </defs>
  <g filter="url(#sticker-shadow)">
    ${outlineInkRing}
    ${dieCutOuterPath}
    <path d="${geom.pathD}" fill="${palette.surface}" />
    ${palette.isDark ? `<rect x="0" y="0" width="512" height="512" fill="url(#dot-matrix)" clip-path="url(#shell-clip)" />` : ''}
    <path d="${geom.pathD}" fill="none" stroke="${finish === 'outline' ? INK_STROKE : palette.borderHairline}" stroke-width="${finish === 'outline' ? 2.5 : 1.5}" />
    ${circleHairline}
    ${ticketPerforation}
    <g clip-path="url(#shell-clip)">
      <g transform="translate(${geom.innerX} ${startY.toFixed(1)}) scale(${scale.toFixed(4)})">
        ${contentParts.join('\n        ')}
      </g>
      ${attributionMarkup}
    </g>
    ${finishOverlay}
    ${floatingStampMarkup}
  </g>
  ${guidesMarkup}
</svg>`;
}
