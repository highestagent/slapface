import { createSticker } from './builder.js';
import type { StickerSpec } from './schema.js';

/**
 * Generates an instant viral 6-sticker NFT Reaction Meme Pack for ANY CoinGecko NFT collection ID.
 * Each sticker pairs the live NFT artwork & live floor price with expressive meme face props!
 */
export function generateNftMemePack(nftId: string, displayName?: string): StickerSpec[] {
  const label = (displayName ?? nftId.replace(/-/g, ' ')).slice(0, 22);
  const src = `nft:${nftId}`;

  return [
    // 1. SWEEP THE FLOOR (Shades + Money Wings + Floor)
    createSticker({ title: `${label} — Sweep`, layout: 'freeform' })
      .useNft(nftId)
      .shell({ shape: 'freeform', palette: 'candy-pop', finish: 'vinyl', borderWidth: 14 })
      .addCaption({
        text: 'SWEEP IT!',
        font: 'bubbly',
        size: 36,
        color: '#FFD43B',
        x: 256,
        y: 98,
        rotation: -5,
      })
      .addAssetImage({ sourceId: src, mask: 'squircle', size: 158, x: 256, y: 232, rotation: -4 })
      .addDoodle({ kind: 'shades', size: 112, x: 254, y: 210, rotation: -4 })
      .addDoodle({ kind: 'money-wings', size: 96, x: 378, y: 158, rotation: 16 })
      .addPrice({
        sourceId: src,
        currencyMode: 'native',
        size: 'md',
        label: 'FLOOR',
        x: 256,
        y: 368,
        rotation: 2,
      })
      .addDelta({ sourceId: src, timeframe: '24h', x: 368, y: 318, rotation: 8 })
      .build(),

    // 2. LFG LASER EYES (Laser Eyes + Rocket + Holo)
    createSticker({ title: `${label} — LFG Laser`, layout: 'freeform' })
      .useNft(nftId)
      .shell({ shape: 'freeform', palette: 'obsidian-gold', finish: 'holo', borderWidth: 14 })
      .addCaption({
        text: 'LFG!!',
        font: 'bubbly',
        size: 42,
        color: '#FF2A55',
        x: 256,
        y: 94,
        rotation: -7,
      })
      .addAssetImage({ sourceId: src, mask: 'squircle', size: 160, x: 234, y: 238, rotation: -5 })
      .addDoodle({ kind: 'laser-eyes', size: 138, x: 254, y: 222, rotation: -5 })
      .addDoodle({ kind: 'rocket', size: 88, x: 382, y: 150, rotation: 24 })
      .addPrice({
        sourceId: src,
        currencyMode: 'native',
        size: 'md',
        label: 'LIVE FLOOR',
        x: 256,
        y: 374,
        rotation: -2,
      })
      .addStamp({ text: 'SEND IT', tone: 'coral', rotation: 9, x: 120, y: 318 })
      .build(),

    // 3. COPE / STILL HOLDING (Anime Crying Tears + Sweat Drop)
    createSticker({ title: `${label} — Cope Tears`, layout: 'freeform' })
      .useNft(nftId)
      .shell({ shape: 'cloud-puff', palette: 'sky-bounce', finish: 'matte', borderWidth: 14 })
      .addCaption({
        text: "I'M FINE",
        font: 'bubbly',
        size: 34,
        color: '#38BDF8',
        x: 256,
        y: 108,
        rotation: 4,
      })
      .addAssetImage({ sourceId: src, mask: 'squircle', size: 144, x: 256, y: 234, rotation: 3 })
      .addDoodle({ kind: 'tears', size: 118, x: 256, y: 254, rotation: 3 })
      .addDoodle({ kind: 'sweat', size: 64, x: 356, y: 162, rotation: 12 })
      .addDelta({ sourceId: src, timeframe: '24h', x: 256, y: 356, rotation: -3 })
      .addStamp({ text: 'STILL HOLDING', tone: 'sky', rotation: -7, x: 256, y: 404 })
      .build(),

    // 4. GM WHALE ROYALTY (Crown + Sparkles + Candy Heart)
    createSticker({ title: `${label} — GM Whale`, layout: 'freeform' })
      .useNft(nftId)
      .shell({ shape: 'scalloped-seal', palette: 'bubblegum', finish: 'gloss', borderWidth: 14 })
      .addAssetImage({ sourceId: src, mask: 'circle', size: 154, x: 256, y: 242, rotation: -4 })
      .addDoodle({ kind: 'crown', size: 90, x: 244, y: 130, rotation: -10 })
      .addDoodle({ kind: 'sparkles', size: 74, x: 372, y: 176, rotation: 12 })
      .addDoodle({ kind: 'heart', size: 64, x: 138, y: 194, rotation: -14 })
      .addCaption({
        text: 'GM FRENS!',
        font: 'bubbly',
        size: 32,
        color: '#FF4D94',
        x: 256,
        y: 368,
        rotation: 2,
      })
      .build(),

    // 5. U SOLD?! / PAPER HANDS (Clown Nose + ??? + Anger Pop)
    createSticker({ title: `${label} — U Sold?!`, layout: 'freeform' })
      .useNft(nftId)
      .shell({ shape: 'freeform', palette: 'candy-pop', finish: 'outline', borderWidth: 12 })
      .addCaption({
        text: 'U SOLD?!',
        font: 'bubbly',
        size: 38,
        color: '#FF5C5C',
        x: 256,
        y: 98,
        rotation: 5,
      })
      .addAssetImage({ sourceId: src, mask: 'squircle', size: 156, x: 256, y: 238, rotation: -3 })
      .addDoodle({ kind: 'clown-nose', size: 54, x: 256, y: 246, rotation: 0 })
      .addDoodle({ kind: 'question', size: 88, x: 376, y: 160, rotation: 10 })
      .addDoodle({ kind: 'anger', size: 62, x: 140, y: 162, rotation: -8 })
      .addPrice({
        sourceId: src,
        currencyMode: 'native',
        size: 'md',
        label: 'FLOOR NOW',
        x: 256,
        y: 374,
        rotation: -2,
      })
      .build(),

    // 6. DIAMOND HANDS (Diamond + Rainbow + Never Selling)
    createSticker({ title: `${label} — Diamond`, layout: 'freeform' })
      .useNft(nftId)
      .shell({ shape: 'freeform', palette: 'butter-mint', finish: 'holo', borderWidth: 14 })
      .addDoodle({ kind: 'rainbow', size: 112, x: 256, y: 102, rotation: -2 })
      .addAssetImage({ sourceId: src, mask: 'squircle', size: 152, x: 256, y: 232, rotation: 4 })
      .addDoodle({ kind: 'diamond', size: 84, x: 132, y: 260, rotation: -16 })
      .addDoodle({ kind: 'diamond', size: 84, x: 380, y: 254, rotation: 16 })
      .addCaption({
        text: 'NEVER SELLING',
        font: 'bubbly',
        size: 28,
        color: '#22C55E',
        x: 256,
        y: 368,
        rotation: -3,
      })
      .addStamp({ text: 'WAGMI', tone: 'emerald', rotation: 8, x: 368, y: 146 })
      .build(),
  ];
}
