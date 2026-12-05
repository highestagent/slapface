import { createSticker } from './builder';
import type { StickerSpec } from './schema';

export interface StickerRecipe {
  id: string;
  name: string;
  tagline: string;
  category: 'coin' | 'nft' | 'mashup' | 'market';
  spec: StickerSpec;
}

export const STARTER_RECIPES: StickerRecipe[] = [
  {
    id: 'price-sparkline',
    name: 'Live Price & Sparkline',
    tagline: 'Die-cut vinyl card with coin emblem, split-decimal price, 24h pill, and 7d curve',
    category: 'coin',
    spec: createSticker({ title: 'Bitcoin Live Vinyl' })
      .useCoin('bitcoin', { vsCurrency: 'usd' })
      .shell({
        shape: 'die-cut-card',
        palette: 'paper-ink',
        finish: 'vinyl',
        borderWidth: 14,
      })
      .addAssetImage({ sourceId: 'coin:bitcoin', mask: 'circle', size: 62 })
      .addIdentity({ sourceId: 'coin:bitcoin', showSymbol: true, showRank: true })
      .addPrice({ sourceId: 'coin:bitcoin', splitDecimals: true, size: 'lg' })
      .addDelta({ sourceId: 'coin:bitcoin', timeframe: '24h', style: 'pill' })
      .addSparkline({ sourceId: 'coin:bitcoin', fillArea: true, showDot: true, height: 74 })
      .addStamp({ text: 'LIVE', tone: 'emerald', rotation: -6, placement: 'top-right' })
      .build(),
  },
  {
    id: 'nft-floor-flex',
    name: 'NFT Floor Flex',
    tagline: 'Collection artwork with native ETH floor, 24h change, volume, and holders',
    category: 'nft',
    spec: createSticker({ title: 'Pudgy Penguins Floor' })
      .useNft('pudgy-penguins')
      .shell({
        shape: 'squircle',
        palette: 'slate-cobalt',
        finish: 'gloss',
        borderWidth: 14,
      })
      .addAssetImage({ sourceId: 'nft:pudgy-penguins', mask: 'squircle', size: 74 })
      .addIdentity({ sourceId: 'nft:pudgy-penguins', showSymbol: true, showChain: true })
      .addPrice({
        sourceId: 'nft:pudgy-penguins',
        currencyMode: 'native',
        splitDecimals: true,
        size: 'lg',
        label: 'FLOOR PRICE',
      })
      .addDelta({ sourceId: 'nft:pudgy-penguins', timeframe: '24h', style: 'pill' })
      .addStats({ sourceId: 'nft:pudgy-penguins', metrics: ['volume_24h', 'holders'] })
      .addStamp({ text: 'NFT', tone: 'violet', rotation: -7, placement: 'top-right' })
      .build(),
  },
  {
    id: 'coin-nft-mashup',
    name: 'Coin × NFT Mashup',
    tagline: 'Composable multi-source sticker pairing a live coin with an NFT collection',
    category: 'mashup',
    spec: createSticker({ title: 'ETH × Pudgy Mashup' })
      .useCoin('ethereum', { vsCurrency: 'usd' })
      .useNft('pudgy-penguins')
      .shell({
        shape: 'speech-bubble',
        palette: 'obsidian-gold',
        finish: 'holo',
        borderWidth: 14,
      })
      .addAssetImage({ sourceId: 'coin:ethereum', mask: 'circle', size: 58 })
      .addAssetImage({ sourceId: 'nft:pudgy-penguins', mask: 'squircle', size: 58 })
      .addPrice({ sourceId: 'coin:ethereum', splitDecimals: true, size: 'md', label: 'ETH SPOT' })
      .addDelta({ sourceId: 'coin:ethereum', timeframe: '24h', style: 'pill' })
      .addPrice({
        sourceId: 'nft:pudgy-penguins',
        currencyMode: 'native',
        splitDecimals: true,
        size: 'sm',
        label: 'PUDGY FLOOR',
      })
      .addCaption({ text: 'FLOOR SWEEP MODE', font: 'display', size: 19, pill: true })
      .build(),
  },
  {
    id: 'minimal-coin-seal',
    name: 'Collector Coin Seal',
    tagline: 'Circular die-cut collector stamp with large logo, price, and custom slogan',
    category: 'coin',
    spec: createSticker({ title: 'Solana Collector Seal' })
      .useCoin('solana', { vsCurrency: 'usd' })
      .shell({
        shape: 'circle-seal',
        palette: 'gecko-mint',
        finish: 'vinyl',
        borderWidth: 16,
      })
      .addAssetImage({ sourceId: 'coin:solana', mask: 'ring', size: 76 })
      .addIdentity({ sourceId: 'coin:solana', showSymbol: true, showRank: true })
      .addPrice({ sourceId: 'coin:solana', splitDecimals: true, size: 'md' })
      .addDelta({ sourceId: 'coin:solana', timeframe: '24h', style: 'pill' })
      .addCaption({ text: 'GM BUILDERS', font: 'mono', size: 15, align: 'center', pill: true })
      .build(),
  },
  {
    id: 'market-pulse',
    name: 'Market Pulse & Sentiment',
    tagline: 'Global crypto market cap, BTC dominance, and live Fear & Greed Index',
    category: 'market',
    spec: createSticker({ title: 'Global Market Pulse' })
      .useGlobal()
      .shell({
        shape: 'die-cut-card',
        palette: 'cyber-lime',
        finish: 'outline',
        borderWidth: 12,
      })
      .addCaption({ text: 'CRYPTO PULSE', font: 'display', size: 28, align: 'left' })
      .addDelta({ sourceId: 'global', timeframe: '24h', style: 'pill' })
      .addStats({
        sourceId: 'global',
        metrics: ['fear_greed', 'market_cap', 'btc_dominance'],
      })
      .addStamp({ text: '24H', tone: 'emerald', rotation: -6, placement: 'top-right' })
      .build(),
  },
  {
    id: 'trending-ticket',
    name: 'Trending Top 3 Ticket',
    tagline: 'Perforated ticket-stub die-cut listing the top 3 trending coins right now',
    category: 'market',
    spec: createSticker({ title: 'Trending Coins Ticket' })
      .useTrending({ category: 'coins', limit: 3 })
      .shell({
        shape: 'ticket-stub',
        palette: 'terracotta-cream',
        finish: 'matte',
        borderWidth: 14,
      })
      .addCaption({ text: 'TRENDING NOW', font: 'display', size: 23, align: 'left' })
      .addTrendingStrip({ sourceId: 'trending:coins', maxItems: 3 })
      .addStamp({ text: 'HOT', tone: 'coral', rotation: -9, placement: 'top-right' })
      .build(),
  },
];
