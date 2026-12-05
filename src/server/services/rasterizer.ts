import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { strToU8, zipSync } from 'fflate';
import sharp from 'sharp';
import type { ExportFormat, StickerSpec } from '../../shared/sticker';

function getBundledFontFiles(): string[] {
  const fontsDir = path.resolve(process.cwd(), 'assets/fonts');
  if (!fs.existsSync(fontsDir)) return [];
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

  if (format === 'webp') {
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
