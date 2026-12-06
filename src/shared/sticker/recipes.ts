import { createSticker } from './builder.js';
import type { StickerSpec } from './schema.js';

export interface StickerRecipe {
  id: string;
  name: string;
  tagline: string;
  category: 'nft' | 'coin' | 'mashup' | 'market';
  spec: StickerSpec;
}

export const STARTER_RECIPES: StickerRecipe[] = [
  {
    id: 'pudgy-sweep-meme',
    name: 'Pudgy Sweep Meme',
    tagline:
      'Viral NFT die-cut sticker with deal-with-it shades, crown, cash wings & live ETH floor',
    category: 'nft',
    spec: createSticker({ title: 'Pudgy Sweep Meme', layout: 'freeform' })
      .useNft('pudgy-penguins')
      .shell({
        shape: 'freeform',
        palette: 'candy-pop',
        finish: 'vinyl',
        borderWidth: 14,
      })
      .addCaption({
        text: 'SWEEP IT!',
        font: 'bubbly',
        size: 36,
        color: '#FFD43B',
        x: 256,
        y: 94,
        rotation: -5,
      })
      .addAssetImage({
        sourceId: 'nft:pudgy-penguins',
        mask: 'squircle',
        size: 156,
        x: 244,
        y: 232,
        rotation: -5,
      })
      .addDoodle({ kind: 'crown', size: 80, x: 226, y: 132, rotation: -12 })
      .addDoodle({ kind: 'shades', size: 108, x: 242, y: 210, rotation: -5 })
      .addDoodle({ kind: 'money-wings', size: 96, x: 378, y: 162, rotation: 16 })
      .addDelta({ sourceId: 'nft:pudgy-penguins', timeframe: '24h', x: 370, y: 294, rotation: 8 })
      .addPrice({
        sourceId: 'nft:pudgy-penguins',
        currencyMode: 'native',
        splitDecimals: true,
        size: 'md',
        label: 'LIVE FLOOR',
        x: 248,
        y: 372,
        rotation: 2,
      })
      .addDoodle({ kind: 'sparkles', size: 68, x: 118, y: 292, rotation: -14 })
      .build(),
  },
  {
    id: 'nft-laser-lfg',
    name: 'NFT Laser Eyes LFG',
    tagline: 'Holo die-cut reaction sticker with neon laser eyes, moon rocket & live floor',
    category: 'nft',
    spec: createSticker({ title: 'Pudgy Laser LFG', layout: 'freeform' })
      .useNft('pudgy-penguins')
      .shell({
        shape: 'freeform',
        palette: 'obsidian-gold',
        finish: 'holo',
        borderWidth: 14,
      })
      .addCaption({
        text: 'LFG!!',
        font: 'bubbly',
        size: 42,
        color: '#FF2A55',
        x: 256,
        y: 94,
        rotation: -7,
      })
      .addAssetImage({
        sourceId: 'nft:pudgy-penguins',
        mask: 'squircle',
        size: 160,
        x: 234,
        y: 238,
        rotation: -5,
      })
      .addDoodle({ kind: 'laser-eyes', size: 138, x: 254, y: 222, rotation: -5 })
      .addDoodle({ kind: 'rocket', size: 88, x: 382, y: 150, rotation: 24 })
      .addPrice({
        sourceId: 'nft:pudgy-penguins',
        currencyMode: 'native',
        splitDecimals: true,
        size: 'md',
        label: 'FLOOR',
        x: 256,
        y: 376,
        rotation: -2,
      })
      .addStamp({ text: 'SEND IT', tone: 'coral', rotation: 9, x: 120, y: 318 })
      .build(),
  },
  {
    id: 'nft-cope-tears',
    name: 'Floor Cope Tears',
    tagline: 'Hilarious anime crying tears + nervous sweat drop + live floor delta meme',
    category: 'nft',
    spec: createSticker({ title: 'Still Holding Cope', layout: 'freeform' })
      .useNft('pudgy-penguins')
      .shell({
        shape: 'cloud-puff',
        palette: 'sky-bounce',
        finish: 'matte',
        borderWidth: 14,
      })
      .addCaption({
        text: "I'M FINE",
        font: 'bubbly',
        size: 34,
        color: '#38BDF8',
        x: 256,
        y: 108,
        rotation: 4,
      })
      .addAssetImage({
        sourceId: 'nft:pudgy-penguins',
        mask: 'squircle',
        size: 144,
        x: 256,
        y: 234,
        rotation: 3,
      })
      .addDoodle({ kind: 'tears', size: 118, x: 256, y: 254, rotation: 3 })
      .addDoodle({ kind: 'sweat', size: 64, x: 356, y: 162, rotation: 12 })
      .addDelta({ sourceId: 'nft:pudgy-penguins', timeframe: '24h', x: 256, y: 356, rotation: -3 })
      .addStamp({ text: 'STILL HOLDING', tone: 'sky', rotation: -7, x: 256, y: 404 })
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
    id: 'btc-moon-pack',
    name: 'BTC Moon Sticker',
    tagline: 'Organic die-cut vinyl cluster with crowned Bitcoin, price bubble, 7d wave & sparkles',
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
];
