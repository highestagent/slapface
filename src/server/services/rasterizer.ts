import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { strToU8, zipSync } from 'fflate';
import type * as GifencTypes from 'gifenc';
import sharp from 'sharp';
import {
  applyAnimationFrame,
  renderStickerSvg,
  type ExportFormat,
  type ResolvedSourceMap,
  type StickerSpec,
} from '../../shared/sticker/index.js';

const require = createRequire(import.meta.url);
const { GIFEncoder, quantize, applyPalette } = require('gifenc') as typeof GifencTypes;

function getBundledFontFiles(): string[] {
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'assets/fonts'),
    path.resolve(moduleDir, '../../../assets/fonts'),
    path.resolve(moduleDir, '../../assets/fonts'),
  ];
  const fontsDir = candidates.find((dir) => fs.existsSync(dir));
  if (!fontsDir) return [];
  return fs
    .readdirSync(fontsDir)
    .filter((file) => file.endsWith('.ttf') || file.endsWith('.otf'))
    .map((file) => path.join(fontsDir, file));
}

let cachedFontFiles: string[] | null = null;

function resolveFontFiles(): string[] {
  if (cachedFontFiles === null) {
    cachedFontFiles = getBundledFontFiles();
  }
  return cachedFontFiles;
}

export interface RasterizedSticker {
  buffer: Buffer;
  contentType: string;
  extension: string;
  size: number;
}

function renderSvgToRgba(
  svg: string,
  size: number,
): { pixels: Uint8Array; width: number; height: number } {
  const fontFiles = resolveFontFiles();
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
    font: {
      fontFiles,
      loadSystemFonts: fontFiles.length === 0,
      defaultFontFamily: 'Plus Jakarta Sans',
    },
  });
  const rendered = resvg.render();
  return {
    pixels: rendered.pixels,
    width: rendered.width,
    height: rendered.height,
  };
}

export async function rasterizeStickerSvg(
  svg: string,
  format: ExportFormat,
  size: number = 512,
): Promise<RasterizedSticker> {
  if (format === 'svg') {
    return {
      buffer: Buffer.from(svg, 'utf-8'),
      contentType: 'image/svg+xml; charset=utf-8',
      extension: 'svg',
      size,
    };
  }

  const fontFiles = resolveFontFiles();
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
    font: {
      fontFiles,
      loadSystemFonts: fontFiles.length === 0,
      defaultFontFamily: 'Plus Jakarta Sans',
    },
  });

  const pngBytes = resvg.render().asPng();

  const pipeline = sharp(pngBytes).resize(size, size, {
    fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });

  if (format === 'webp' || format === 'awebp') {
    const buffer = await pipeline.webp({ quality: 92, alphaQuality: 100 }).toBuffer();
    return {
      buffer,
      contentType: 'image/webp',
      extension: 'webp',
      size,
    };
  }

  const buffer = await pipeline.png({ compressionLevel: 9 }).toBuffer();
  return {
    buffer,
    contentType: 'image/png',
    extension: 'png',
    size,
  };
}

/**
 * Renders a smooth, transparent, seamlessly looping Animated GIF or Animated WebP sticker
 * across N keyframe poses using bundled OFL fonts and clean 1-bit alpha disposal (no ghosting).
 */
export async function rasterizeAnimatedSticker(
  spec: StickerSpec,
  resolved: ResolvedSourceMap,
  format: 'gif' | 'awebp',
  options?: { size?: number; frames?: number; delayMs?: number; includeGuides?: boolean },
): Promise<RasterizedSticker> {
  const size = Math.min(512, Math.max(128, Math.round(options?.size ?? 384)));
  const frameCount = Math.min(16, Math.max(4, options?.frames ?? 10));
  const delayMs = options?.delayMs ?? 85;
  const fallbackAnim = spec.shell.finish === 'holo' ? 'holo-shine' : 'bounce';

  const gif = GIFEncoder();

  for (let i = 0; i < frameCount; i += 1) {
    const phase = i / frameCount;
    const frameSpec = applyAnimationFrame(spec, phase, fallbackAnim);
    const frameSvg = renderStickerSvg(frameSpec, resolved, {
      size,
      includeGuides: options?.includeGuides ?? false,
    });
    const { pixels, width, height } = renderSvgToRgba(frameSvg, size);

    // Threshold alpha cleanly for crisp white die-cut edges with zero halo fringing
    const cleanRgba = new Uint8Array(pixels.length);
    for (let p = 0; p < pixels.length; p += 4) {
      const a = pixels[p + 3]!;
      if (a < 96) {
        cleanRgba[p] = 0;
        cleanRgba[p + 1] = 0;
        cleanRgba[p + 2] = 0;
        cleanRgba[p + 3] = 0;
      } else {
        cleanRgba[p] = pixels[p]!;
        cleanRgba[p + 1] = pixels[p + 1]!;
        cleanRgba[p + 2] = pixels[p + 2]!;
        cleanRgba[p + 3] = 255;
      }
    }

    const palette = quantize(cleanRgba, 256, { format: 'rgba4444', oneBitAlpha: true });
    const indexed = applyPalette(cleanRgba, palette, 'rgba4444');
    const transparentIndex = palette.findIndex((c) => c[3] === 0);

    gif.writeFrame(indexed, width, height, {
      palette,
      delay: delayMs,
      repeat: 0,
      dispose: 2,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
    });
  }

  gif.finish();
  const gifBuffer = Buffer.from(gif.bytes());

  if (format === 'awebp') {
    const webpBuffer = await sharp(gifBuffer, { animated: true })
      .webp({ loop: 0, quality: 90, alphaQuality: 100 })
      .toBuffer();
    return {
      buffer: webpBuffer,
      contentType: 'image/webp',
      extension: 'webp',
      size,
    };
  }

  return {
    buffer: gifBuffer,
    contentType: 'image/gif',
    extension: 'gif',
    size,
  };
}

export async function renderStickerOutput(
  spec: StickerSpec,
  resolved: ResolvedSourceMap,
  format: ExportFormat,
  options?: { size?: number; includeGuides?: boolean },
): Promise<RasterizedSticker> {
  const size = options?.size ?? 512;
  if (format === 'gif' || format === 'awebp') {
    return rasterizeAnimatedSticker(spec, resolved, format, {
      size: Math.min(512, size),
      includeGuides: options?.includeGuides,
    });
  }
  const svg = renderStickerSvg(spec, resolved, {
    size,
    includeGuides: options?.includeGuides ?? false,
  });
  return rasterizeStickerSvg(svg, format, size);
}

export function slugifyFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'sticker'
  );
}

export interface RenderedPackItem {
  spec: StickerSpec;
  svg: string;
}

export async function buildStickerPackZip(options: {
  name: string;
  format: 'webp' | 'png' | 'svg' | 'all';
  size: number;
  items: RenderedPackItem[];
}): Promise<Buffer> {
  const formatsToInclude: ExportFormat[] =
    options.format === 'all' ? ['webp', 'png', 'svg'] : [options.format];

  const files: Record<string, Uint8Array> = {};
  const manifestEntries: Array<{
    index: number;
    title: string;
    files: string[];
    sources: StickerSpec['sources'];
  }> = [];

  for (let i = 0; i < options.items.length; i += 1) {
    const item = options.items[i]!;
    const prefix = String(i + 1).padStart(2, '0');
    const slug = slugifyFilename(item.spec.title);
    const entryFiles: string[] = [];

    for (const fmt of formatsToInclude) {
      const rendered = await rasterizeStickerSvg(item.svg, fmt, options.size);
      const filename = `${prefix}-${slug}.${rendered.extension}`;
      files[filename] = new Uint8Array(rendered.buffer);
      entryFiles.push(filename);
    }

    manifestEntries.push({
      index: i + 1,
      title: item.spec.title,
      files: entryFiles,
      sources: item.spec.sources,
    });
  }

  const manifest = {
    name: options.name,
    generatedAt: new Date().toISOString(),
    generator: 'GeckoStamp',
    attribution: 'Powered by CoinGecko API',
    dimensions: `${options.size}x${options.size}`,
    formats: formatsToInclude,
    stickers: manifestEntries,
  };

  files['pack.json'] = strToU8(JSON.stringify(manifest, null, 2));

  const zipped = zipSync(files, { level: 6 });
  return Buffer.from(zipped);
}
