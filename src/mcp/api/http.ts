/**
 * Minimal HTTP core for the SlapFace REST API: URL building, JSON + binary requests,
 * timeouts, and normalized API errors. Transport-agnostic — inject any `fetch`
 * (global fetch for the hosted API, or an in-process `app.fetch` adapter).
 */

export type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface HttpCoreOptions {
  baseUrl: string;
  fetch?: FetchLike;
  /** Per-request timeout. Rendering animated GIFs can take a while on cold starts. */
  timeoutMs?: number;
  /** Extra headers sent with every request (e.g. user-agent, x-forwarded-for). */
  headers?: Record<string, string>;
}

export interface BinaryPayload {
  bytes: Uint8Array;
  contentType: string;
  headers: Headers;
}

export const DEFAULT_TIMEOUT_MS = 45_000;

export class SlapFaceApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.name = 'SlapFaceApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error(`SlapFace base URL must start with http:// or https:// (got "${baseUrl}")`);
  }
  return trimmed;
}

/** Joins `baseUrl + path` and appends defined query params (skipping null/undefined/''). */
export function buildUrl(baseUrl: string, path: string, query?: Query): string {
  const url = new URL(`${normalizeBaseUrl(baseUrl)}${path.startsWith('/') ? path : `/${path}`}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function toApiError(res: Response): Promise<SlapFaceApiError> {
  const text = await res.text().catch(() => '');
  try {
    const parsed = JSON.parse(text) as {
      error?: { code?: string; message?: string; details?: unknown };
    };
    if (parsed?.error?.message) {
      return new SlapFaceApiError(
        parsed.error.message,
        res.status,
        parsed.error.code ?? `HTTP_${res.status}`,
        parsed.error.details,
      );
    }
  } catch {
    // Non-JSON error body (e.g. a platform timeout page) — fall through.
  }
  const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 200);
  return new SlapFaceApiError(
    `SlapFace API responded ${res.status}${snippet ? `: ${snippet}` : ''}`,
    res.status,
    `HTTP_${res.status}`,
  );
}

export class HttpCore {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly headers: Record<string, string>;

  constructor(options: HttpCoreOptions) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl);
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.headers = options.headers ?? {};
  }

  url(path: string, query?: Query): string {
    return buildUrl(this.baseUrl, path, query);
  }

  async getJson<T>(path: string, query?: Query): Promise<T> {
    const res = await this.send(this.url(path, query), { method: 'GET' }, 'application/json');
    return (await res.json()) as T;
  }

  async postJson<T>(path: string, body: unknown): Promise<T> {
    const res = await this.send(
      this.url(path),
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
      },
      'application/json',
    );
    return (await res.json()) as T;
  }

  async getBinary(path: string, query?: Query): Promise<BinaryPayload> {
    return this.readBinary(await this.send(this.url(path, query), { method: 'GET' }, '*/*'));
  }

  async postBinary(path: string, body: unknown): Promise<BinaryPayload> {
    const res = await this.send(
      this.url(path),
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
      },
      '*/*',
    );
    return this.readBinary(res);
  }

  private async readBinary(res: Response): Promise<BinaryPayload> {
    return {
      bytes: new Uint8Array(await res.arrayBuffer()),
      contentType: res.headers.get('content-type') ?? 'application/octet-stream',
      headers: res.headers,
    };
  }

  private async send(url: string, init: RequestInit, accept: string): Promise<Response> {
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        ...init,
        headers: { accept, ...this.headers, ...(init.headers as Record<string, string>) },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      const timedOut = err instanceof Error && err.name === 'TimeoutError';
      throw new SlapFaceApiError(
        timedOut
          ? `SlapFace API timed out after ${this.timeoutMs}ms`
          : `Could not reach SlapFace API: ${reason}`,
        timedOut ? 504 : 503,
        timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
      );
    }
    if (!res.ok) throw await toApiError(res);
    return res;
  }
}
