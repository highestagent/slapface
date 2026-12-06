/**
 * Custom raid-pack mascots: the API accepts a PNG/JPEG data URI up to ~68K chars. Agents
 * rarely have an image that small, so this normalizes any PNG/JPEG/WebP/GIF input into a
 * transparent PNG (or JPEG fallback) that fits, using sharp only when shrinking is needed.
 */

export const MAX_MASCOT_DATA_URI_LENGTH = 68_000;

const DATA_URI_RE = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;

export class MascotImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MascotImageError';
  }
}

const toDataUri = (mime: 'png' | 'jpeg', bytes: Uint8Array) =>
  `data:image/${mime};base64,${Buffer.from(bytes).toString('base64')}`;

function sniffMime(bytes: Uint8Array): 'png' | 'jpeg' | 'webp' | 'gif' | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return 'gif';
  if (bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50)
    return 'webp';
  return null;
}

export function decodeImageDataUri(dataUri: string): Uint8Array {
  const match = DATA_URI_RE.exec(dataUri.trim());
  if (!match) {
    throw new MascotImageError(
      'mascot_image must be a base64 data URI like data:image/png;base64,… (png, jpeg, webp or gif).',
    );
  }
  return new Uint8Array(Buffer.from(match[2]!.replace(/\s+/g, ''), 'base64'));
}

/** Returns a PNG/JPEG data URI that the raid-pack API accepts, shrinking the image if needed. */
export async function toMascotDataUri(bytes: Uint8Array): Promise<string> {
  const mime = sniffMime(bytes);
  if (!mime) throw new MascotImageError('Mascot must be a PNG, JPEG, WebP or GIF image.');

  if (mime === 'png' || mime === 'jpeg') {
    const direct = toDataUri(mime, bytes);
    if (direct.length <= MAX_MASCOT_DATA_URI_LENGTH) return direct;
  }

  const { default: sharp } = await import('sharp');
  const attempts: Array<() => Promise<{ mime: 'png' | 'jpeg'; data: Buffer }>> = [
    async () => ({
      mime: 'png',
      data: await sharp(bytes, { animated: false })
        .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
        .png({ compressionLevel: 9 })
        .toBuffer(),
    }),
    async () => ({
      mime: 'png',
      data: await sharp(bytes, { animated: false })
        .resize(192, 192, { fit: 'inside', withoutEnlargement: true })
        .png({ palette: true, colours: 128, compressionLevel: 9 })
        .toBuffer(),
    }),
    async () => ({
      mime: 'jpeg',
      data: await sharp(bytes, { animated: false })
        .resize(192, 192, { fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 78 })
        .toBuffer(),
    }),
  ];

  for (const attempt of attempts) {
    const { mime: outMime, data } = await attempt();
    const uri = toDataUri(outMime, data);
    if (uri.length <= MAX_MASCOT_DATA_URI_LENGTH) return uri;
  }
  throw new MascotImageError(
    'Mascot image is too detailed to fit the 50 KB limit even after shrinking.',
  );
}
