import { TtlCache } from './cache.js';

const ALLOWED_IMAGE_HOSTS = new Set([
  'coin-images.coingecko.com',
  'assets.coingecko.com',
  'www.coingecko.com',
  'static.coingecko.com',
  'images.coingecko.com',
]);

function isAllowedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_IMAGE_HOSTS.has(lower) || lower.endsWith('.coingecko.com');
}

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const IMAGE_TTL_MS = 15 * 60_000;

export interface ProxiedImage {
  buffer: Buffer;
  contentType: string;
}

export class ImageProxyError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ImageProxyError';
    this.status = status;
    this.code = code;
  }
}

export function validateAllowedImageUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ImageProxyError(400, 'INVALID_IMAGE_URL', 'Provided image URL is malformed.');
  }

  if (parsed.protocol !== 'https:') {
    throw new ImageProxyError(400, 'INVALID_IMAGE_PROTOCOL', 'Only HTTPS image URLs are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new ImageProxyError(
      400,
      'INVALID_IMAGE_URL',
      'Credentials in image URLs are not allowed.',
    );
  }

  if (!isAllowedHost(parsed.hostname)) {
    throw new ImageProxyError(
      403,
      'IMAGE_HOST_NOT_ALLOWED',
      `Image host "${parsed.hostname}" is not on the CoinGecko CDN allowlist.`,
    );
  }

  return parsed;
}

export class ImageProxyService {
  private readonly cache: TtlCache;
  private readonly fetchImpl: typeof fetch;

  constructor(options?: { cache?: TtlCache; fetchImpl?: typeof fetch }) {
    this.cache = options?.cache ?? new TtlCache(250);
    this.fetchImpl = options?.fetchImpl ?? fetch;
  }

  async fetchImage(rawUrl: string): Promise<ProxiedImage> {
    const validated = validateAllowedImageUrl(rawUrl);
    const cacheKey = validated.toString();

    return this.cache.getOrLoad(cacheKey, IMAGE_TTL_MS, async () => {
      let response: Response;
      try {
        response = await this.fetchImpl(cacheKey, {
          headers: { Accept: 'image/*' },
          signal: AbortSignal.timeout(10_000),
        });
      } catch (error) {
        throw new ImageProxyError(
          502,
          'IMAGE_FETCH_FAILED',
          `Failed to fetch CoinGecko asset image: ${error instanceof Error ? error.message : 'network error'}`,
        );
      }

      if (!response.ok) {
        throw new ImageProxyError(
          response.status === 404 ? 404 : 502,
          'IMAGE_UPSTREAM_ERROR',
          `CoinGecko image CDN returned HTTP ${response.status}.`,
        );
      }

      const contentType = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
      if (!contentType.startsWith('image/')) {
        throw new ImageProxyError(
          415,
          'UNSUPPORTED_IMAGE_TYPE',
          `Upstream asset is not an image (${contentType || 'unknown'}).`,
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
        throw new ImageProxyError(413, 'IMAGE_TOO_LARGE', 'Asset image exceeds 4 MB limit.');
      }

      return {
        buffer: Buffer.from(arrayBuffer),
        contentType,
      };
    });
  }

  async toDataUri(rawUrl: string | null | undefined): Promise<string | null> {
    if (!rawUrl) return null;
    if (rawUrl.startsWith('data:image/')) return rawUrl;
    try {
      const { buffer, contentType } = await this.fetchImage(rawUrl);
      return `data:${contentType};base64,${buffer.toString('base64')}`;
    } catch {
      return null;
    }
  }
}
