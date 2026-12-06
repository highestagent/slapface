export interface CompressedMascot {
  dataUri: string;
  width: number;
  height: number;
  mime: 'image/png' | 'image/jpeg';
  bytes: number;
}

const MAX_DATA_URI_CHARS = 64_000;
const PNG_DIMENSION_STEPS = [220, 180, 148, 120, 96, 76];
const JPEG_QUALITIES = [0.84, 0.72, 0.58, 0.45];

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function hasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const { data } = ctx.getImageData(0, 0, w, h);
  // Stride across alpha channel quickly (every 4th pixel) for zero UI lag
  for (let i = 3; i < data.length; i += 16) {
    if ((data[i] ?? 255) < 250) {
      return true;
    }
  }
  return false;
}

/**
 * Compresses any uploaded mascot image (PNG/JPEG/WebP/GIF first frame) into a crisp
 * Resvg-compatible `data:image/png` (if transparent) or `data:image/jpeg` (if opaque)
 * strictly under 64 KB so it renders reliably on canvas, server PNG/GIF/WebP exports,
 * Telegram 6-packs, and self-cleaning short links.
 */
export async function compressMascotFile(file: File): Promise<CompressedMascot> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, or WebP mascot image.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image is too large (max 12 MB before compression).');
  }

  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Could not read image dimensions.');
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const drawScaled = (maxDim: number): { w: number; h: number } => {
    const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
    const w = Math.max(24, Math.round(srcW * ratio));
    const h = Math.max(24, Math.round(srcH * ratio));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return { w, h };
  };

  const initial = drawScaled(PNG_DIMENSION_STEPS[0]!);
  const transparent = hasTransparency(ctx, initial.w, initial.h);

  if (transparent) {
    for (const step of PNG_DIMENSION_STEPS) {
      const { w, h } = drawScaled(step);
      const dataUri = canvas.toDataURL('image/png');
      if (dataUri.length <= MAX_DATA_URI_CHARS) {
        return {
          dataUri,
          width: w,
          height: h,
          mime: 'image/png',
          bytes: Math.round((dataUri.length * 3) / 4),
        };
      }
    }
  }

  // Opaque image (or ultra-detailed transparent PNG that still exceeded 64 KB):
  // paint onto crisp white sticker base and encode as compact JPEG.
  const drawOpaque = (maxDim: number): { w: number; h: number } => {
    const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
    const w = Math.max(24, Math.round(srcW * ratio));
    const h = Math.max(24, Math.round(srcH * ratio));
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return { w, h };
  };

  for (const dim of [220, 176, 136]) {
    const { w, h } = drawOpaque(dim);
    for (const q of JPEG_QUALITIES) {
      const dataUri = canvas.toDataURL('image/jpeg', q);
      if (dataUri.length <= MAX_DATA_URI_CHARS) {
        return {
          dataUri,
          width: w,
          height: h,
          mime: 'image/jpeg',
          bytes: Math.round((dataUri.length * 3) / 4),
        };
      }
    }
  }

  throw new Error('Could not compress that mascot under 48 KB — try a simpler PNG or JPG.');
}
