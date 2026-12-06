/**
 * Tool-result builders: every sticker tool answers the same way — a one-line headline,
 * a compact JSON block (live numbers + render URLs for every format + share page), an
 * optional PNG preview the model can look at, and an optional local save.
 */
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { ZodRawShape } from 'zod';
import {
  STICKER_MAX_SIZE,
  STICKER_MIN_SIZE,
  SlapFaceApiError,
  type FormatUrls,
  type StickerFormat,
  type StickerSpec,
} from '../api/index.js';
import type { ToolContext } from '../context.js';

type Content = CallToolResult['content'][number];

export const text = (value: string): Content => ({ type: 'text', text: value });

export const json = (value: unknown): Content => text(JSON.stringify(value, null, 2));

export const image = (bytes: Uint8Array, mimeType: string): Content => ({
  type: 'image',
  data: Buffer.from(bytes).toString('base64'),
  mimeType,
});

const ERROR_HINTS: Record<string, string> = {
  ASSET_NOT_FOUND:
    'Check the id/ticker with search_assets or lookup_memecoin, then retry with the exact id.',
  VALIDATION_ERROR:
    'Fix the listed fields. Generated specs from make_* tools (include_spec: true) are always valid starting points.',
  RATE_LIMITED: 'Rate limited — wait about a minute before retrying.',
  TIMEOUT:
    'Rendering took too long — retry, or use a smaller size or a still format (png/webp) instead of gif.',
  NETWORK_ERROR: 'The SlapFace API is unreachable. Check SLAPFACE_API_URL and connectivity.',
};

/** Converts any thrown error into an MCP tool error the model can act on. */
export function errorResult(err: unknown): CallToolResult {
  if (err instanceof SlapFaceApiError) {
    const hint = ERROR_HINTS[err.code] ?? (err.status === 404 ? ERROR_HINTS.ASSET_NOT_FOUND : '');
    const details =
      err.details !== undefined ? `\nDetails: ${JSON.stringify(err.details).slice(0, 1500)}` : '';
    return {
      isError: true,
      content: [
        text(
          `SlapFace API error ${err.code} (${err.status}): ${err.message}${details}${hint ? `\nHint: ${hint}` : ''}`,
        ),
      ],
    };
  }
  return {
    isError: true,
    content: [text(`SlapFace MCP error: ${err instanceof Error ? err.message : String(err)}`)],
  };
}

/** Wraps a tool handler so failures come back as `isError` results instead of protocol errors. */
export function safely<Args extends unknown[]>(
  handler: (...args: Args) => Promise<CallToolResult>,
): (...args: Args) => Promise<CallToolResult> {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (err) {
      return errorResult(err);
    }
  };
}

/** Drops local-only fields (like `save_to`) when the server has no filesystem access. */
export function withLocalFields<S extends ZodRawShape>(
  ctx: ToolContext,
  shape: S,
  localKeys: ReadonlyArray<keyof S>,
): S {
  if (ctx.files) return shape;
  const copy = { ...shape };
  for (const key of localKeys) delete copy[key];
  return copy;
}

export async function saveOutput(
  ctx: ToolContext,
  saveTo: string | undefined,
  load: () => Promise<Uint8Array>,
): Promise<string | undefined> {
  if (!saveTo || !ctx.files) return undefined;
  return ctx.files.write(saveTo, await load());
}

async function loadPreview(ctx: ToolContext, url: string): Promise<Content> {
  try {
    const payload = await ctx.client.download(url);
    return image(payload.bytes, payload.contentType);
  } catch (err) {
    return text(`(preview unavailable: ${err instanceof Error ? err.message : String(err)})`);
  }
}

/** PNG preview of a POST-rendered spec (for stickers that have no GET URL, like pack items). */
export async function specPreview(
  ctx: ToolContext,
  spec: StickerSpec | undefined,
): Promise<Content | undefined> {
  if (!spec || ctx.previewSize <= 0) return undefined;
  try {
    const payload = await ctx.client.render(spec, { format: 'png', size: previewSizeOf(ctx) });
    return image(payload.bytes, payload.contentType);
  } catch {
    return undefined;
  }
}

export interface StickerOutput {
  /** Human one-liner, e.g. "🚀 $PEPE — MEGA PUMP (+18.4% 24h)". */
  headline: string;
  /** Live numbers and metadata worth reasoning about. */
  data: Record<string, unknown>;
  format: StickerFormat;
  size: number;
  /** Live GET render URL per format, at the requested size. */
  formats: FormatUrls;
  /** Same sticker as a PNG at preview size. */
  previewUrl: string;
  /** Shareable landing page with a 1200×630 OG card that opens the sticker in the studio. */
  pageUrl?: string;
  spec?: StickerSpec;
  extra?: Record<string, unknown>;
}

export interface StickerResultOptions {
  preview: boolean;
  saveTo?: string;
}

/** Standard result for any GET-renderable sticker. */
export async function stickerResult(
  ctx: ToolContext,
  out: StickerOutput,
  opts: StickerResultOptions,
): Promise<CallToolResult> {
  const primaryUrl = out.formats[out.format];
  const [savedTo, preview] = await Promise.all([
    saveOutput(ctx, opts.saveTo, async () => (await ctx.client.download(primaryUrl)).bytes),
    opts.preview && ctx.previewSize > 0 ? loadPreview(ctx, out.previewUrl) : undefined,
  ]);

  const body = {
    ...out.data,
    image: { format: out.format, size: out.size, url: primaryUrl },
    formats: out.formats,
    ...(out.pageUrl ? { sharePage: out.pageUrl } : {}),
    ...(out.extra ?? {}),
    ...(savedTo ? { savedTo } : {}),
    ...(out.spec ? { spec: out.spec } : {}),
  };

  return { content: [text(out.headline), json(body), ...(preview ? [preview] : [])] };
}

/** Preview edge length clamped to what the render API accepts. */
export const previewSizeOf = (ctx: ToolContext) =>
  Math.min(STICKER_MAX_SIZE, Math.max(STICKER_MIN_SIZE, ctx.previewSize));

export const pct = (value: number | null | undefined) =>
  value === null || value === undefined ? 'n/a' : `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
