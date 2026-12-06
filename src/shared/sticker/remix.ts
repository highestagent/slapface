import { unzlibSync, zlibSync } from 'fflate';
import { stickerSpecSchema, type StickerSpec } from './schema.js';

const MAX_REMIX_TOKEN_LENGTH = 12_000;
const MAX_DECOMPRESSED_BYTES = 24_000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(token: string): Uint8Array {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const b64 = padded + '='.repeat(padLen);

  if (typeof atob === 'function') {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

/**
 * Encodes any StickerSpec into a compact, zero-backend URL-safe remix token
 * using zlib compression + base64url.
 */
export function encodeRemixToken(spec: StickerSpec): string {
  const json = JSON.stringify(spec);
  const utf8 = new TextEncoder().encode(json);
  const compressed = zlibSync(utf8, { level: 6 });
  return bytesToBase64Url(compressed);
}

/**
 * Decodes and Zod-validates a URL remix token back into a safe StickerSpec.
 * Returns null for malformed, oversized, or invalid tokens.
 */
export function decodeRemixToken(token: string): StickerSpec | null {
  try {
    const clean = token.trim().replace(/^#?s=/, '');
    if (!clean || clean.length > MAX_REMIX_TOKEN_LENGTH) return null;
    const compressed = base64UrlToBytes(clean);
    const inflated = unzlibSync(compressed);
    if (inflated.byteLength > MAX_DECOMPRESSED_BYTES) return null;
    const json = new TextDecoder().decode(inflated);
    const parsed = JSON.parse(json) as unknown;
    const validated = stickerSpecSchema.safeParse(parsed);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

export function buildRemixUrl(origin: string, spec: StickerSpec): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/#s=${encodeRemixToken(spec)}`;
}
