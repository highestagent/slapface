import { describe, expect, it } from 'vitest';
import {
  DOODLE_KINDS,
  STARTER_RECIPES,
  buildQuickStickerSpec,
  buildRemixUrl,
  createSticker,
  decodeRemixToken,
  encodeRemixToken,
  escapeXml,
  formatCompactCurrency,
  formatSplitPrice,
  generateAutoMoodSticker,
  generateFloorBattleSticker,
  getFreeformLayerBox,
  renderStickerSvg,
  stickerSpecSchema,
  type ResolvedNftData,
  type ResolvedSourceMap,
} from '../index.js';

const MOCK_SOURCES: ResolvedSourceMap = {
  'coin:bitcoin': {
    kind: 'coin',
    id: 'bitcoin',
    name: 'Bitcoin',
    symbol: 'btc',
    vsCurrency: 'usd',
    imageUrl: 'https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png',
    currentPrice: 94726.5,
    priceChange24h: 3.42,
    priceChange7d: 8.15,
    marketCap: 1890000000000,
    marketCapRank: 1,
    volume24h: 31600000000,
    athChangePercentage: -12.4,
    circulatingSupply: 19800000,
    sparkline7d: [90100, 91200, 90800, 92400, 93100, 94000, 94726.5],
    lastUpdated: '2026-12-05T12:00:00Z',
  },
  'coin:ethereum': {
    kind: 'coin',
    id: 'ethereum',
    name: 'Ethereum',
    symbol: 'eth',
    vsCurrency: 'usd',
    imageUrl: 'https://coin-images.coingecko.com/coins/images/279/large/ethereum.png',
    currentPrice: 3420.18,
    priceChange24h: -1.15,
    priceChange7d: 2.34,
    marketCap: 412000000000,
    marketCapRank: 2,
    volume24h: 18200000000,
    athChangePercentage: -29.1,
    circulatingSupply: 120400000,
    sparkline7d: [3480, 3450, 3410, 3440, 3425, 3420.18],
    lastUpdated: '2026-12-05T12:00:00Z',
  },
  'coin:solana': {
    kind: 'coin',
    id: 'solana',
    name: 'Solana',
    symbol: 'sol',
    vsCurrency: 'usd',
    imageUrl: null,
    currentPrice: 214.88,
    priceChange24h: 6.72,
    priceChange7d: 14.5,
    marketCap: 102000000000,
    marketCapRank: 5,
    volume24h: 5400000000,
    athChangePercentage: -8.2,
    circulatingSupply: 475000000,
    sparkline7d: [190, 198, 204, 209, 214.88],
    lastUpdated: '2026-12-05T12:00:00Z',
  },
  'nft:pudgy-penguins': {
    kind: 'nft',
    id: 'pudgy-penguins',
    name: 'Pudgy Penguins',
    symbol: 'PPG',
    platform: 'ethereum',
    imageUrl: 'https://coin-images.coingecko.com/nft_contracts/images/38/small_2x/pudgy.jpg',
    bannerUrl: null,
    nativeCurrencySymbol: 'ETH',
    floorPriceNative: 11.45,
    floorPriceUsd: 39160.2,
    floorChange24hUsd: 4.18,
    floorChange7dUsd: 11.2,
    marketCapUsd: 348000000,
    marketCapRank: 3,
    volume24hUsd: 890000,
    uniqueAddresses: 5174,
    totalSupply: 8888,
  },
  global: {
    kind: 'global',
    totalMarketCapUsd: 3420000000000,
    totalVolume24hUsd: 142000000000,
    marketCapChange24hUsd: 2.34,
    btcDominance: 55.2,
    ethDominance: 12.1,
    activeCryptocurrencies: 16420,
    fearAndGreed: {
      value: 72,
      sentiment: 'greed',
    },
  },
  'trending:coins': {
    kind: 'trending',
    category: 'coins',
    items: [
      {
        id: 'bitcoin',
        name: 'Bitcoin',
        symbol: 'BTC',
        imageUrl: null,
        priceLabel: '$94,726',
        change24h: 3.42,
        rank: 1,
      },
      {
        id: 'solana',
        name: 'Solana',
        symbol: 'SOL',
        imageUrl: null,
        priceLabel: '$214.88',
        change24h: 6.72,
        rank: 2,
      },
      {
        id: 'bonk',
        name: 'Bonk',
        symbol: 'BONK',
        imageUrl: null,
        priceLabel: '$0.000032',
        change24h: -2.14,
        rank: 3,
      },
    ],
  },
};

describe('format helpers', () => {
  it('splits tabular currency decimals cleanly', () => {
    expect(formatSplitPrice(94726.5, 'usd')).toEqual({
      whole: '$94,726',
      fraction: '.50',
      suffix: '',
    });
    expect(formatSplitPrice(0.00000593, 'usd')).toEqual({
      whole: '$0',
      fraction: '.00000593',
      suffix: '',
    });
    expect(formatSplitPrice(11.45, 'ETH', true)).toEqual({
      whole: '11',
      fraction: '.45',
      suffix: ' ETH',
    });
  });

  it('formats compact market caps and escapes XML', () => {
    expect(formatCompactCurrency(1890000000000, 'usd')).toBe('$1.89T');
    expect(formatCompactCurrency(31600000000, 'usd')).toBe('$31.60B');
    expect(escapeXml('<BTC & "ETH">')).toBe('&lt;BTC &amp; &quot;ETH&quot;&gt;');
  });
});

describe('composable builder and quick spec', () => {
  it('builds a valid multi-source Coin x NFT composable spec', () => {
    const spec = createSticker({ title: 'BTC × Pudgy' })
      .useCoin('bitcoin')
      .useNft('pudgy-penguins')
      .shell({ shape: 'die-cut-card', finish: 'holo', palette: 'obsidian-gold' })
      .addAssetImage({ sourceId: 'coin:bitcoin' })
      .addAssetImage({ sourceId: 'nft:pudgy-penguins', mask: 'squircle' })
      .addPrice({ sourceId: 'coin:bitcoin' })
      .addDelta({ sourceId: 'coin:bitcoin' })
      .addStats({ sourceId: 'nft:pudgy-penguins', metrics: ['volume_24h', 'holders'] })
      .addStamp({ text: 'LIVE' })
      .build();

    expect(stickerSpecSchema.parse(spec)).toEqual(spec);
    expect(spec.sources).toHaveLength(2);
    expect(spec.layers).toHaveLength(6);
  });

  it('constructs a quick spec from URL query params', () => {
    const spec = buildQuickStickerSpec({
      coin: 'bitcoin',
      nft: 'pudgy-penguins',
      finish: 'gloss',
      palette: 'gecko-mint',
      caption: 'GM CRYPTO',
      stamp: 'HOT',
    });

    expect(spec.sources.map((s) => s.sourceId)).toEqual(['coin:bitcoin', 'nft:pudgy-penguins']);
    expect(spec.shell.finish).toBe('gloss');
    expect(spec.shell.palette).toBe('gecko-mint');
    expect(spec.layers.some((l) => l.type === 'caption' && l.text === 'GM CRYPTO')).toBe(true);
    expect(spec.layers.some((l) => l.type === 'stamp' && l.text === 'HOT')).toBe(true);
  });
});

describe('SVG sticker renderer', () => {
  it('renders every starter recipe into valid SVG with live values', () => {
    for (const recipe of STARTER_RECIPES) {
      const svg = renderStickerSvg(recipe.spec, MOCK_SOURCES, { size: 512 });
      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).toContain('viewBox="0 0 512 512"');
      expect(svg).toContain('POWERED BY COINGECKO');
    }
  });

  it('escapes user caption text safely and renders studio guides only when requested', () => {
    const spec = createSticker({ title: 'Safe <Test>' })
      .useCoin('bitcoin')
      .addCaption({ text: 'BTC > FIAT & <ALL>' })
      .build();

    const cleanSvg = renderStickerSvg(spec, MOCK_SOURCES);
    expect(cleanSvg).toContain('BTC &gt; FIAT &amp; &lt;ALL&gt;');
    expect(cleanSvg).not.toContain('SAFE 512×512');

    const guidedSvg = renderStickerSvg(spec, MOCK_SOURCES, { includeGuides: true });
    expect(guidedSvg).toContain('SAFE 512×512');
    expect(guidedSvg).toContain('DIE-CUT SAFE');
  });

  it('renders Fear & Greed Index, NFT floor, and freeform organic die-cut doodles', () => {
    const pulseRecipe = STARTER_RECIPES.find((r) => r.id === 'market-pulse')!;
    const pulseSvg = renderStickerSvg(pulseRecipe.spec, MOCK_SOURCES);
    expect(pulseSvg).toContain('72/100');
    expect(pulseSvg).toContain('55.2%');

    const nftRecipe = STARTER_RECIPES.find((r) => r.id === 'pudgy-sweep-meme')!;
    const nftSvg = renderStickerSvg(nftRecipe.spec, MOCK_SOURCES);
    expect(nftSvg).toContain('SWEEP IT!');
    expect(nftSvg).toContain('11');
    expect(nftSvg).toContain('.45');
    expect(nftSvg).toContain('ETH');

    const freeformSpec = createSticker({ title: 'Freeform Doodle Cluster', layout: 'freeform' })
      .useCoin('bitcoin')
      .shell({ shape: 'freeform', finish: 'vinyl', palette: 'candy-pop' })
      .addAssetImage({ sourceId: 'coin:bitcoin', x: 220, y: 210, size: 120 })
      .addDoodle({ kind: 'gecko', x: 340, y: 180, size: 84, rotation: 10 })
      .addCaption({ text: 'GM!', x: 256, y: 340, font: 'bubbly' })
      .build();

    const freeformSvg = renderStickerSvg(freeformSpec, MOCK_SOURCES);
    expect(freeformSvg).toContain('filter="url(#freeform-diecut)"');
    expect(freeformSvg).toContain('data-layer-id=');
    expect(DOODLE_KINDS.length).toBeGreaterThanOrEqual(12);

    const box = getFreeformLayerBox(freeformSpec.layers[0]!, MOCK_SOURCES);
    expect(box.x).toBe(220);
    expect(box.y).toBe(210);
    expect(box.width).toBe(120);
  });
});

describe('viral X/CT meme mechanics (Auto-Mood, VS Battle, Remix URL)', () => {
  const baseNft = MOCK_SOURCES['nft:pudgy-penguins'] as ResolvedNftData;

  it('adapts Auto-Mood stickers dynamically across market tiers', () => {
    const pump = generateAutoMoodSticker({ ...baseNft, floorChange24hUsd: 16.4 });
    expect(pump.mood.tier).toBe('mega-pump');
    expect(pump.spec.shell.finish).toBe('holo');
    expect(pump.spec.shell.animation).toBe('laser');
    expect(pump.spec.layers.some((l) => l.type === 'doodle' && l.kind === 'laser-eyes')).toBe(true);

    const rekt = generateAutoMoodSticker({ ...baseNft, floorChange24hUsd: -22.5 });
    expect(rekt.mood.tier).toBe('rekt');
    expect(rekt.spec.layers.some((l) => l.type === 'doodle' && l.kind === 'clown-nose')).toBe(true);

    const crab = generateAutoMoodSticker({ ...baseNft, floorChange24hUsd: -0.4 });
    expect(crab.mood.tier).toBe('crab');
    expect(crab.spec.layers.some((l) => l.type === 'caption' && l.text === 'WEN FLOOR?')).toBe(
      true,
    );
  });

  it('builds a live Floor Battle VS sticker crowning the 24h winner', () => {
    const rivalNft: ResolvedNftData = {
      ...baseNft,
      id: 'bored-ape-yacht-club',
      name: 'Bored Ape Yacht Club',
      symbol: 'BAYC',
      floorPriceNative: 5.5,
      floorChange24hUsd: -14.2,
    };

    const battle = generateFloorBattleSticker(baseNft, rivalNft);
    expect(battle.winner).toBe('left');
    expect(battle.headline).toBe('MOGGED!!');
    expect(battle.spec.sources).toHaveLength(2);
    expect(battle.spec.layers.some((l) => l.type === 'stamp' && l.text === 'VS')).toBe(true);
    expect(battle.spec.layers.some((l) => l.type === 'doodle' && l.kind === 'crown')).toBe(true);
    expect(battle.spec.layers.some((l) => l.type === 'doodle' && l.kind === 'clown-nose')).toBe(
      true,
    );

    const svg = renderStickerSvg(battle.spec, {
      'nft:pudgy-penguins': baseNft,
      'nft:bored-ape-yacht-club': rivalNft,
    });
    expect(svg).toContain('MOGGED!!');
    expect(svg).toContain('VS');
  });

  it('round-trips compressed zero-backend Remix URL tokens safely', () => {
    const spec = STARTER_RECIPES[0]!.spec;
    const token = encodeRemixToken(spec);
    expect(token.length).toBeGreaterThan(20);
    expect(token).not.toMatch(/[+/=]/);

    const decoded = decodeRemixToken(token);
    expect(decoded).toEqual(spec);

    const url = buildRemixUrl('https://geckostamp.app/', spec);
    expect(url.startsWith('https://geckostamp.app/#s=')).toBe(true);
    expect(decodeRemixToken(url.split('#')[1]!)).toEqual(spec);

    expect(decodeRemixToken('not-valid-base64!!!')).toBeNull();
    expect(decodeRemixToken('')).toBeNull();
  });
});
