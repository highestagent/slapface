import type {
  DataSourceSpec,
  ExportFormat,
  ResolvedCoinData,
  ResolvedSourceMap,
  ResolvedTrendingItem,
  StickerSpec,
} from '../../shared/sticker';

export interface ApiHealthResponse {
  status: string;
  coingecko: {
    mode: 'demo' | 'pro' | 'keyless';
    connected: boolean;
    geckoSays?: string;
  };
  cache: {
    size: number;
    hits: number;
    misses: number;
  };
}

export interface SearchResponse {
  query: string;
  coins: Array<{
    id: string;
    name: string;
    symbol: string;
    rank: number | null;
    imageUrl: string | null;
  }>;
  nfts: Array<{
    id: string;
    name: string;
    symbol: string;
    imageUrl: string | null;
  }>;
}

export interface OnchainPoolItem {
  id: string;
  network: string;
  address: string;
  name: string;
  baseTokenAddress: string | null;
  priceUsd: number | null;
  change24h: number | null;
}

export const IMAGE_PROXY_PREFIX = '/api/v1/assets/image?url=';

export function proxiedImage(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  return `${IMAGE_PROXY_PREFIX}${encodeURIComponent(url)}`;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function fetchHealth(): Promise<ApiHealthResponse> {
  return fetchJson<ApiHealthResponse>('/api/v1/health');
}

export function searchCoinGecko(query: string): Promise<SearchResponse> {
  return fetchJson<SearchResponse>(`/api/v1/search?q=${encodeURIComponent(query)}`);
}

export async function fetchTrending(): Promise<{
  coins: ResolvedTrendingItem[];
  nfts: ResolvedTrendingItem[];
}> {
  return fetchJson<{ coins: ResolvedTrendingItem[]; nfts: ResolvedTrendingItem[] }>(
    '/api/v1/trending',
  );
}

export async function fetchTopCoins(vsCurrency = 'usd', perPage = 16): Promise<ResolvedCoinData[]> {
  const data = await fetchJson<{ coins: ResolvedCoinData[] }>(
    `/api/v1/coins/markets?vs_currency=${encodeURIComponent(vsCurrency)}&per_page=${perPage}&sparkline=true`,
  );
  return data.coins;
}

export async function fetchOnchainPools(query: string): Promise<OnchainPoolItem[]> {
  const data = await fetchJson<{ pools: OnchainPoolItem[] }>(
    `/api/v1/onchain/search?q=${encodeURIComponent(query)}`,
  );
  return data.pools;
}

export async function resolveSources(sources: DataSourceSpec[]): Promise<ResolvedSourceMap> {
  if (sources.length === 0) return {};
  const data = await fetchJson<{ sources: ResolvedSourceMap }>('/api/v1/stickers/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sources }),
  });
  return data.sources;
}

export async function renderStickerDownload(
  spec: StickerSpec,
  format: ExportFormat,
  size = 512,
): Promise<Blob> {
  const res = await fetch('/api/v1/stickers/render', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spec, format, size, includeGuides: false }),
  });
  if (!res.ok) {
    let message = `Export failed (${res.status})`;
    try {
      const err = (await res.json()) as { error?: { message?: string } };
      if (err.error?.message) message = err.error.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return res.blob();
}

export async function exportPackDownload(options: {
  name: string;
  format: 'webp' | 'png' | 'svg' | 'all';
  size?: number;
  stickers: StickerSpec[];
}): Promise<Blob> {
  const res = await fetch('/api/v1/stickers/pack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: options.name,
      format: options.format,
      size: options.size ?? 512,
      stickers: options.stickers,
    }),
  });
  if (!res.ok) {
    let message = `Pack export failed (${res.status})`;
    try {
      const err = (await res.json()) as { error?: { message?: string } };
      if (err.error?.message) message = err.error.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return res.blob();
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
