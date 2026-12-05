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
    id: 'btc-moon-pack',
    name: 'BTC Moon Sticker',
    tagline:
      'Organic die-cut vinyl cluster with crowned Bitcoin, puffy price bubble, 7d wave & sparkles',
    category: 'coin',
    spec: createSticker({ title: 'Bitcoin Moon Pack', layout: 'freeform' })
      .useCoin('bitcoin', { vsCurrency: 'usd' })
      .shell({
        shape: 'freeform',
        palette: 'candy-pop',
        finish: 'vinyl',
        borderWidth: 14,
      })
      .addAssetImage({
        sourceId: 'coin:bitcoin',
        mask: 'circle',
        size: 138,
        x: 204,
        y: 196,
        rotation: -7,
      })
      .addDoodle({ kind: 'crown', size: 78, x: 184, y: 102, rotation: -14 })
      .addDoodle({ kind: 'sparkles', size: 76, x: 356, y: 128, rotation: 10 })
      .addDelta({ sourceId: 'coin:bitcoin', timeframe: '24h', x: 344, y: 206, rotation: 7 })
      .addPrice({
        sourceId: 'coin:bitcoin',
        splitDecimals: true,
        size: 'lg',
        x: 256,
        y: 304,
        rotation: -2,
      })
      .addSparkline({
        sourceId: 'coin:bitcoin',
        fillArea: true,
        showDot: true,
        height: 62,
        x: 256,
        y: 386,
        rotation: 1,
      })
      .addStamp({ text: 'LIVE!', tone: 'emerald', rotation: 10, x: 120, y: 274 })
      .build(),
  },
  {
    id: 'nft-floor-flex',
    name: 'Pudgy Cutie Flex',
    tagline:
      'Puffy bubblegum cloud sticker with NFT art, native ETH floor, glossy heart & sparkles',
    category: 'nft',
    spec: createSticker({ title: 'Pudgy Floor Cutie', layout: 'freeform' })
      .useNft('pudgy-penguins')
      .shell({
        shape: 'cloud-puff',
        palette: 'bubblegum',
        finish: 'gloss',
        borderWidth: 14,
      })
      .addCaption({
        text: 'SO CUTE!',
        font: 'bubbly',
        size: 32,
        color: '#FF4D94',
        x: 256,
        y: 112,
        rotation: -5,
      })
      .addAssetImage({
        sourceId: 'nft:pudgy-penguins',
        mask: 'squircle',
        size: 130,
        x: 194,
        y: 224,
        rotation: -6,
      })
      .addDoodle({ kind: 'heart', size: 64, x: 356, y: 170, rotation: 14 })
      .addDelta({ sourceId: 'nft:pudgy-penguins', timeframe: '24h', x: 344, y: 242, rotation: 5 })
      .addPrice({
        sourceId: 'nft:pudgy-penguins',
        currencyMode: 'native',
        splitDecimals: true,
        size: 'md',
        label: 'FLOOR',
        x: 262,
        y: 334,
        rotation: 2,
      })
      .addDoodle({ kind: 'sparkles', size: 58, x: 128, y: 318, rotation: -12 })
      .build(),
  },
  {
    id: 'coin-nft-mashup',
    name: 'ETH × Pudgy BFFs',
    tagline: 'Organic holo mashup with cool shades, Ethereum spot, Pudgy floor & rainbow arc',
    category: 'mashup',
    spec: createSticker({ title: 'ETH × Pudgy BFFs', layout: 'freeform' })
      .useCoin('ethereum', { vsCurrency: 'usd' })
      .useNft('pudgy-penguins')
      .shell({
        shape: 'freeform',
        palette: 'sky-bounce',
        finish: 'holo',
        borderWidth: 14,
      })
      .addDoodle({ kind: 'rainbow', size: 108, x: 256, y: 106, rotation: -3 })
      .addAssetImage({
        sourceId: 'coin:ethereum',
        mask: 'circle',
        size: 118,
        x: 186,
        y: 204,
        rotation: -9,
      })
      .addAssetImage({
        sourceId: 'nft:pudgy-penguins',
        mask: 'squircle',
        size: 122,
        x: 318,
        y: 204,
        rotation: 8,
      })
      .addDoodle({ kind: 'shades', size: 84, x: 320, y: 184, rotation: 8 })
      .addPrice({
        sourceId: 'coin:ethereum',
        splitDecimals: true,
        size: 'md',
        label: 'ETH SPOT',
        x: 186,
        y: 318,
        rotation: -3,
      })
      .addPrice({
        sourceId: 'nft:pudgy-penguins',
        currencyMode: 'native',
        splitDecimals: true,
        size: 'sm',
        label: 'FLOOR',
        x: 342,
        y: 320,
        rotation: 4,
      })
      .addCaption({
        text: 'FLOOR SWEEP!',
        font: 'bubbly',
        size: 26,
        color: '#FFD43B',
        x: 256,
        y: 396,
        rotation: -2,
      })
      .build(),
  },
  {
    id: 'gecko-gm-seal',
    name: 'Gecko GM Seal',
    tagline: 'Scalloped collector seal featuring Gecko Buddy, Solana live price & sunny stamp',
    category: 'coin',
    spec: createSticker({ title: 'Solana Gecko GM', layout: 'freeform' })
      .useCoin('solana', { vsCurrency: 'usd' })
      .shell({
        shape: 'scalloped-seal',
        palette: 'butter-mint',
        finish: 'vinyl',
        borderWidth: 14,
      })
      .addDoodle({ kind: 'gecko', size: 114, x: 190, y: 192, rotation: -8 })
      .addAssetImage({
        sourceId: 'coin:solana',
        mask: 'ring',
        size: 94,
        x: 320,
        y: 194,
        rotation: 9,
      })
      .addCaption({
        text: 'GM FRENS!',
        font: 'bubbly',
        size: 32,
        color: '#22C55E',
        x: 256,
        y: 108,
        rotation: -3,
      })
      .addPrice({
        sourceId: 'coin:solana',
        splitDecimals: true,
        size: 'md',
        x: 256,
        y: 304,
        rotation: 0,
      })
      .addDelta({ sourceId: 'coin:solana', timeframe: '24h', x: 256, y: 368, rotation: -3 })
      .build(),
  },
  {
    id: 'market-pulse',
    name: 'Vibe Check Pulse',
    tagline: 'Speech-bubble mood sticker with live Fear & Greed Index, BTC dominance & cozy flame',
    category: 'market',
    spec: createSticker({ title: 'Crypto Vibe Check', layout: 'freeform' })
      .useGlobal()
      .shell({
        shape: 'speech-bubble',
        palette: 'obsidian-gold',
        finish: 'outline',
        borderWidth: 12,
      })
      .addCaption({
        text: 'VIBE CHECK',
        font: 'bubbly',
        size: 34,
        color: '#FFD43B',
        x: 222,
        y: 122,
        rotation: -4,
      })
      .addDoodle({ kind: 'flame', size: 84, x: 374, y: 128, rotation: 10 })
      .addDelta({ sourceId: 'global', timeframe: '24h', x: 256, y: 192, rotation: 2 })
      .addStats({
        sourceId: 'global',
        metrics: ['fear_greed', 'market_cap', 'btc_dominance'],
        x: 256,
        y: 288,
        rotation: 0,
      })
      .build(),
  },
  {
    id: 'trending-ticket',
    name: 'Hot Trending Ticket',
    tagline: 'Notched retro ticket sticker listing the top 3 trending coins with rocket charm',
    category: 'market',
    spec: createSticker({ title: 'Trending Coins Ticket', layout: 'freeform' })
      .useTrending({ category: 'coins', limit: 3 })
      .shell({
        shape: 'ticket-stub',
        palette: 'terracotta-cream',
        finish: 'matte',
        borderWidth: 14,
      })
      .addCaption({
        text: 'HOT RIGHT NOW',
        font: 'bubbly',
        size: 27,
        color: '#FF5C5C',
        x: 224,
        y: 126,
        rotation: -2,
      })
      .addDoodle({ kind: 'rocket', size: 74, x: 382, y: 118, rotation: 24 })
      .addTrendingStrip({
        sourceId: 'trending:coins',
        maxItems: 3,
        x: 256,
        y: 278,
        rotation: 0,
      })
      .build(),
  },
];
