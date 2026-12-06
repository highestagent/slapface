/** Reusable zod input fields so every tool describes formats, sizes and outputs the same way. */
import { z } from 'zod';
import { PACK_FORMATS, STICKER_FORMATS, STICKER_MAX_SIZE, STICKER_MIN_SIZE } from '../api/index.js';

export const formatField = z
  .enum(STICKER_FORMATS)
  .default('png')
  .describe(
    'Output format. png/webp = still, gif/awebp = looping animation (GIF for chats, animated WebP for Telegram/Discord), svg = vector.',
  );

export const sizeField = z
  .number()
  .int()
  .min(STICKER_MIN_SIZE)
  .max(STICKER_MAX_SIZE)
  .default(512)
  .describe('Square edge length in pixels (128–1024). 512 is the Telegram/Discord sticker size.');

export const packFormatField = z
  .enum(PACK_FORMATS)
  .default('webp')
  .describe('Zip contents: webp (Telegram-ready), png, svg, or all three.');

export const previewField = z
  .boolean()
  .default(true)
  .describe('Attach a small PNG preview image of the result so you can see it.');

export const includeSpecField = z
  .boolean()
  .default(false)
  .describe(
    'Also return the full StickerSpec JSON (layers, sources, shell). Only needed if you want to edit it and pass it to render_sticker or share_sticker.',
  );

export const saveToField = z
  .string()
  .min(1)
  .optional()
  .describe(
    'Local file path to write the rendered output to (e.g. ./stickers/pepe.gif). Parent folders are created.',
  );

export const memecoinQueryField = z
  .string()
  .min(1)
  .max(120)
  .describe(
    'Memecoin ticker ($PEPE or pepe), CoinGecko id (dogwifcoin), name, raw contract address (Solana/EVM), or network:address.',
  );

export const nftCollectionField = z
  .string()
  .min(1)
  .max(120)
  .describe(
    'CoinGecko NFT collection id, e.g. pudgy-penguins, bored-ape-yacht-club, cryptopunks, mad-lads, milady-maker. Use search_assets to find ids.',
  );
