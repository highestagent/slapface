import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  MAX_MASCOT_DATA_URI_LENGTH,
  MascotImageError,
  decodeImageDataUri,
  toMascotDataUri,
} from '../mascot.js';
import { TINY_PNG_DATA_URI } from './fixtures.js';

function noise(width: number, height: number) {
  return sharp(randomBytes(width * height * 4), { raw: { width, height, channels: 4 } });
}

describe('custom mascot preparation', () => {
  it('passes small PNGs through untouched', async () => {
    const uri = await toMascotDataUri(decodeImageDataUri(TINY_PNG_DATA_URI));
    expect(uri).toBe(TINY_PNG_DATA_URI);
  });

  it('shrinks large images until they fit the API limit', async () => {
    const big = new Uint8Array(await noise(900, 900).png().toBuffer());
    expect(big.byteLength).toBeGreaterThan(MAX_MASCOT_DATA_URI_LENGTH);

    const uri = await toMascotDataUri(big);
    expect(uri.length).toBeLessThanOrEqual(MAX_MASCOT_DATA_URI_LENGTH);
    expect(uri).toMatch(/^data:image\/(png|jpeg);base64,/);
  });

  it('converts WebP mascots into an accepted format', async () => {
    const webp = new Uint8Array(await noise(64, 64).webp().toBuffer());
    expect(await toMascotDataUri(webp)).toMatch(/^data:image\/png;base64,/);
  });

  it('rejects non-images and malformed data URIs', async () => {
    await expect(toMascotDataUri(new TextEncoder().encode('hello'))).rejects.toBeInstanceOf(
      MascotImageError,
    );
    expect(() => decodeImageDataUri('https://example.com/pepe.png')).toThrow(MascotImageError);
  });
});
