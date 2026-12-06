import { describe, expect, it } from 'vitest';
import {
  computeMcapMilestone,
  generateMcapMilestoneSticker,
  generateMemecoinAutoMood,
  generateMemecoinFlipBattle,
  generateMemecoinRaidPack,
  renderStickerSvg,
  type ResolvedCoinData,
  type ResolvedOnchainData,
} from '../index.js';

const MOCK_PEPE: ResolvedCoinData = {
  kind: 'coin',
  id: 'pepe',
  name: 'Pepe',
  symbol: 'pepe',
  vsCurrency: 'usd',
  imageUrl: null,
  currentPrice: 0.0000185,
  priceChange24h: 16.4,
  priceChange7d: 42.1,
  marketCap: 7_800_000_000,
  marketCapRank: 24,
  volume24h: 1_900_000_000,
  athChangePercentage: -18,
  circulatingSupply: 420_690_000_000_000,
  sparkline7d: [0.000012, 0.000014, 0.000015, 0.0000185],
  lastUpdated: null,
};

const MOCK_SOL_CA: ResolvedOnchainData = {
  kind: 'onchain',
  network: 'solana',
  address: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  name: 'dogwifhat',
  symbol: 'WIF',
  imageUrl: null,
  priceUsd: 2.15,
  priceChange24h: -8.5,
  volume24hUsd: 420_000_000,
  marketCapUsd: 2_150_000_000,
};

const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0s0AAAAASUVORK5CYII=';

describe('memecoin virality engine (raid pack, flippening, milestones, custom mascot)', () => {
  it('computes psychological MCAP milestone targets and progress cleanly', () => {
    const m1 = computeMcapMilestone(7_800_000);
    expect(m1.targetUsd).toBe(10_000_000);
    expect(m1.targetLabel).toBe('$10M');
    expect(m1.progressPct).toBe(78);
    expect(m1.reached).toBe(false);

    const m2 = computeMcapMilestone(12_000_000, 10_000_000);
    expect(m2.reached).toBe(true);
    expect(m2.progressPct).toBe(100);
    expect(m2.headline).toContain('HIT $10M');
  });

  it('builds a 6-sticker Raid Pack for both CoinGecko coins and DEX CAs with optional custom mascot', () => {
    const coinPack = generateMemecoinRaidPack(MOCK_PEPE);
    expect(coinPack).toHaveLength(6);
    expect(coinPack[0]!.title).toContain('$PEPE');
    expect(coinPack.some((s) => s.layers.some((l) => l.type === 'mcap-milestone'))).toBe(true);
    expect(coinPack.some((s) => s.layers.some((l) => l.type === 'sparkline'))).toBe(true);

    const caPack = generateMemecoinRaidPack(MOCK_SOL_CA, TINY_PNG_DATA_URI);
    expect(caPack).toHaveLength(6);
    expect(caPack[0]!.sources[0]?.kind).toBe('onchain');
    const firstImg = caPack[0]!.layers.find((l) => l.type === 'asset-image');
    expect(firstImg?.type === 'asset-image' && firstImg.customImageUrl).toBe(TINY_PNG_DATA_URI);
  });

  it('generates Flippening VS battles comparing 24h pump and MCAP flip multiple', () => {
    const battle = generateMemecoinFlipBattle(MOCK_PEPE, MOCK_SOL_CA);
    expect(battle.winner).toBe('left');
    expect(battle.headline).toBe('MOGGED!!');
    expect(battle.flipLabel).toBe('3.6X TO FLIP');
    expect(battle.spec.sources).toHaveLength(2);
  });

  it('renders mcap-milestone bar, mcap price mode, and custom mascot data URI into valid SVG', () => {
    const autoMood = generateMemecoinAutoMood(MOCK_PEPE, TINY_PNG_DATA_URI);
    expect(autoMood.mood.tier).toBe('mega-pump');

    const milestoneSticker = generateMcapMilestoneSticker(MOCK_PEPE, undefined, TINY_PNG_DATA_URI);
    const svg = renderStickerSvg(milestoneSticker.spec, {
      'coin:pepe': MOCK_PEPE,
    });
    expect(svg).toContain('GOAL $10B');
    expect(svg).toContain('78%');
    expect(svg).toContain(TINY_PNG_DATA_URI);
  });
});
