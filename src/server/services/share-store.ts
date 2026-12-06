import crypto from 'node:crypto';
import { BlobNotFoundError, del, get, list, put } from '@vercel/blob';
import { stickerSpecSchema, type StickerSpec } from '../../shared/sticker/index.js';

export const DEFAULT_SHARE_TTL_DAYS = 14;
export const MAX_SHARE_JSON_BYTES = 84_000;
export const MAX_STORED_SHARES = 5_000;

const BASE62_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SHARE_ID_PATTERN = /^[0-9A-Za-z]{6,16}$/;
const BLOB_PREFIX = 'shares/';

export interface ShareRecord {
  v: 1;
  id: string;
  createdAt: number;
  expiresAt: number;
  spec: StickerSpec;
}

export interface ShareCleanupSummary {
  backend: 'vercel-blob' | 'memory';
  scanned: number;
  deletedExpired: number;
  deletedOverflow: number;
  remaining: number;
}

export interface ShareStore {
  readonly backend: 'vercel-blob' | 'memory';
  readonly ttlDays: number;
  save(spec: StickerSpec): Promise<ShareRecord>;
  get(id: string): Promise<ShareRecord | null>;
  cleanup(options?: { maxShares?: number }): Promise<ShareCleanupSummary>;
}

export class ShareStoreError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ShareStoreError';
    this.status = status;
    this.code = code;
  }
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
}

/**
 * Deterministic 8-character Base62 ID derived from SHA-256 of the canonical sticker JSON.
 * Ensures identical stickers deduplicate to the same single stored object.
 */
export function computeShareId(spec: StickerSpec): string {
  const hash = crypto.createHash('sha256').update(stableJson(spec)).digest();
  let num = hash.readBigUInt64BE(0);
  let out = '';
  for (let i = 0; i < 8; i += 1) {
    const rem = Number(num % 62n);
    out = BASE62_ALPHABET[rem]! + out;
    num /= 62n;
  }
  return out;
}

export function isValidShareId(id: string): boolean {
  return SHARE_ID_PATTERN.test(id);
}

function parseEnvelope(rawText: string, expectedId: string): ShareRecord | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<ShareRecord>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.createdAt !== 'number' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    const specCheck = stickerSpecSchema.safeParse(parsed.spec);
    if (!specCheck.success) return null;
    return {
      v: 1,
      id: typeof parsed.id === 'string' && isValidShareId(parsed.id) ? parsed.id : expectedId,
      createdAt: parsed.createdAt,
      expiresAt: parsed.expiresAt,
      spec: specCheck.data,
    };
  } catch {
    return null;
  }
}

async function readStreamToString(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_SHARE_JSON_BYTES * 2) {
          throw new ShareStoreError(413, 'SHARE_TOO_LARGE', 'Stored share payload exceeded limit.');
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function resolveTtlDays(override?: number): number {
  const raw = override ?? Number(process.env.SHARE_TTL_DAYS || DEFAULT_SHARE_TTL_DAYS);
  if (!Number.isFinite(raw)) return DEFAULT_SHARE_TTL_DAYS;
  return Math.max(1, Math.min(90, Math.round(raw)));
}

/**
 * Bounded LRU in-memory ShareStore for local development & unit testing.
 */
export class MemoryShareStore implements ShareStore {
  readonly backend = 'memory' as const;
  readonly ttlDays: number;
  private readonly maxShares: number;
  private readonly items = new Map<string, ShareRecord>();
  private readonly nowFn: () => number;

  constructor(options: { ttlDays?: number; maxShares?: number; nowFn?: () => number } = {}) {
    this.ttlDays = resolveTtlDays(options.ttlDays);
    this.maxShares = options.maxShares ?? 500;
    this.nowFn = options.nowFn ?? Date.now;
  }

  async save(spec: StickerSpec): Promise<ShareRecord> {
    const validated = stickerSpecSchema.parse(spec);
    const id = computeShareId(validated);
    const now = this.nowFn();
    const record: ShareRecord = {
      v: 1,
      id,
      createdAt: now,
      expiresAt: now + this.ttlDays * 86_400_000,
      spec: validated,
    };

    const serialized = JSON.stringify(record);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_SHARE_JSON_BYTES) {
      throw new ShareStoreError(
        413,
        'SHARE_PAYLOAD_TOO_LARGE',
        'Sticker specification exceeds maximum share size.',
      );
    }

    // Refresh insertion order for LRU eviction
    this.items.delete(id);
    this.items.set(id, record);

    if (this.items.size > this.maxShares) {
      await this.cleanup({ maxShares: this.maxShares });
    }

    return record;
  }

  async get(id: string): Promise<ShareRecord | null> {
    if (!isValidShareId(id)) return null;
    const found = this.items.get(id);
    if (!found) return null;
    if (found.expiresAt <= this.nowFn()) {
      this.items.delete(id);
      return null;
    }
    return found;
  }

  async cleanup(options: { maxShares?: number } = {}): Promise<ShareCleanupSummary> {
    const cap = options.maxShares ?? this.maxShares;
    const now = this.nowFn();
    const scanned = this.items.size;
    let deletedExpired = 0;
    let deletedOverflow = 0;

    for (const [id, rec] of this.items.entries()) {
      if (rec.expiresAt <= now) {
        this.items.delete(id);
        deletedExpired += 1;
      }
    }

    if (this.items.size > cap) {
      const sorted = Array.from(this.items.values()).sort((a, b) => a.createdAt - b.createdAt);
      const excess = sorted.slice(0, this.items.size - cap);
      for (const rec of excess) {
        this.items.delete(rec.id);
        deletedOverflow += 1;
      }
    }

    return {
      backend: 'memory',
      scanned,
      deletedExpired,
      deletedOverflow,
      remaining: this.items.size,
    };
  }
}

/**
 * Private Vercel Blob ShareStore with triple-layer resource cleanup:
 * 1. Content-addressed deduplication (identical specs share 1 tiny ~1.5 KB JSON blob).
 * 2. Native Vercel Blob `ttlDays` automatic server-side deletion.
 * 3. Lazy read-time expiry deletion + daily Cron sweep enforcing maxShares cap.
 */
export class VercelBlobShareStore implements ShareStore {
  readonly backend = 'vercel-blob' as const;
  readonly ttlDays: number;
  private readonly token: string;
  private readonly maxShares: number;
  private readonly recentCache = new Map<string, ShareRecord>();

  constructor(options: { token: string; ttlDays?: number; maxShares?: number }) {
    this.token = options.token;
    this.ttlDays = resolveTtlDays(options.ttlDays);
    this.maxShares = options.maxShares ?? MAX_STORED_SHARES;
  }

  private pathname(id: string): string {
    return `${BLOB_PREFIX}${id}.json`;
  }

  private rememberInWarmCache(record: ShareRecord): void {
    this.recentCache.delete(record.id);
    this.recentCache.set(record.id, record);
    if (this.recentCache.size > 200) {
      const oldestKey = this.recentCache.keys().next().value;
      if (oldestKey) this.recentCache.delete(oldestKey);
    }
  }

  async save(spec: StickerSpec): Promise<ShareRecord> {
    const validated = stickerSpecSchema.parse(spec);
    const id = computeShareId(validated);
    const now = Date.now();

    // Avoid redundant Blob writes if this warm instance just wrote the exact same spec recently
    const warm = this.recentCache.get(id);
    if (warm && warm.expiresAt - now > (this.ttlDays - 1) * 86_400_000) {
      return warm;
    }

    const record: ShareRecord = {
      v: 1,
      id,
      createdAt: now,
      expiresAt: now + this.ttlDays * 86_400_000,
      spec: validated,
    };

    const payload = JSON.stringify(record);
    if (Buffer.byteLength(payload, 'utf8') > MAX_SHARE_JSON_BYTES) {
      throw new ShareStoreError(
        413,
        'SHARE_PAYLOAD_TOO_LARGE',
        'Sticker specification exceeds maximum share size.',
      );
    }

    await put(this.pathname(id), payload, {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
      ttlDays: this.ttlDays,
      token: this.token,
    });

    this.rememberInWarmCache(record);
    return record;
  }

  async get(id: string): Promise<ShareRecord | null> {
    if (!isValidShareId(id)) return null;
    const now = Date.now();

    const warm = this.recentCache.get(id);
    if (warm) {
      if (warm.expiresAt > now) return warm;
      this.recentCache.delete(id);
    }

    const blobPath = this.pathname(id);
    try {
      const result = await get(blobPath, {
        access: 'private',
        token: this.token,
      });
      if (!result || result.statusCode !== 200 || !result.stream) return null;
      const text = await readStreamToString(result.stream);
      const record = parseEnvelope(text, id);
      if (!record) {
        // Corrupt or legacy invalid blob — clean up eagerly
        void del(result.blob.url, { token: this.token }).catch(() => undefined);
        return null;
      }
      if (record.expiresAt <= now) {
        // Expired before UTC midnight sweep — delete eagerly
        void del(result.blob.url, { token: this.token }).catch(() => undefined);
        return null;
      }
      this.rememberInWarmCache(record);
      return record;
    } catch (err) {
      if (err instanceof BlobNotFoundError) return null;
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('not found') || msg.includes('404')) return null;
      throw err;
    }
  }

  async cleanup(options: { maxShares?: number } = {}): Promise<ShareCleanupSummary> {
    const cap = options.maxShares ?? this.maxShares;
    const cutoffMs = Date.now() - this.ttlDays * 86_400_000;
    const allBlobs: Array<{ url: string; uploadedAt: number }> = [];

    let cursor: string | undefined;
    let pages = 0;
    do {
      const page = await list({
        prefix: BLOB_PREFIX,
        limit: 1000,
        cursor,
        token: this.token,
      });
      for (const blob of page.blobs) {
        allBlobs.push({
          url: blob.url,
          uploadedAt: new Date(blob.uploadedAt).getTime(),
        });
      }
      cursor = page.hasMore ? page.cursor : undefined;
      pages += 1;
    } while (cursor && pages < 20);

    const expiredUrls: string[] = [];
    const activeBlobs: Array<{ url: string; uploadedAt: number }> = [];

    for (const item of allBlobs) {
      if (item.uploadedAt <= cutoffMs) {
        expiredUrls.push(item.url);
      } else {
        activeBlobs.push(item);
      }
    }

    const overflowUrls: string[] = [];
    if (activeBlobs.length > cap) {
      activeBlobs.sort((a, b) => a.uploadedAt - b.uploadedAt);
      const overflowCount = activeBlobs.length - cap;
      for (let i = 0; i < overflowCount; i += 1) {
        overflowUrls.push(activeBlobs[i]!.url);
      }
    }

    const toDelete = [...expiredUrls, ...overflowUrls];
    for (let i = 0; i < toDelete.length; i += 100) {
      const batch = toDelete.slice(i, i + 100);
      await del(batch, { token: this.token });
    }

    return {
      backend: 'vercel-blob',
      scanned: allBlobs.length,
      deletedExpired: expiredUrls.length,
      deletedOverflow: overflowUrls.length,
      remaining: Math.max(0, allBlobs.length - toDelete.length),
    };
  }
}

/**
 * Sliding-window per-IP rate limiter with automatic stale-bucket pruning so memory stays bounded.
 */
export class ShareRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly buckets = new Map<string, number[]>();
  private lastPrunedAt = Date.now();

  constructor(maxRequests = 25, windowMs = 60_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  allow(key: string, now = Date.now()): boolean {
    if (now - this.lastPrunedAt > this.windowMs * 2 || this.buckets.size > 1000) {
      for (const [bucketKey, timestamps] of this.buckets.entries()) {
        const recent = timestamps.filter((t) => now - t < this.windowMs);
        if (recent.length === 0) this.buckets.delete(bucketKey);
        else this.buckets.set(bucketKey, recent);
      }
      this.lastPrunedAt = now;
    }

    const existing = this.buckets.get(key) ?? [];
    const recent = existing.filter((t) => now - t < this.windowMs);
    if (recent.length >= this.maxRequests) {
      this.buckets.set(key, recent);
      return false;
    }
    recent.push(now);
    this.buckets.set(key, recent);
    return true;
  }
}

export function createDefaultShareStore(): ShareStore {
  const blobToken = (process.env.BLOB_READ_WRITE_TOKEN ?? '').trim();
  if (blobToken) {
    return new VercelBlobShareStore({ token: blobToken });
  }
  return new MemoryShareStore();
}
