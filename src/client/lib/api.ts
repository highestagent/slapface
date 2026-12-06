import type {
  AutoMoodResult,
  DataSourceSpec,
  ExportFormat,
  FloorBattleResult,
  McapMilestoneInfo,
  MemecoinAutoMoodResult,
  MemecoinFlipBattleResult,
  MemecoinMilestoneResult,
  MemecoinTarget,
  ResolvedCoinData,
  ResolvedNftData,
  ResolvedSourceMap,
  ResolvedTrendingItem,
  StickerSpec,
} from '../../shared/sticker';

export interface ApiHealthResponse {
  status: string;
  coingecko: {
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

export interface NftMarketsResponse {
  source: 'markets' | 'fallback';
  page: number;
  order: string;
  assetPlatformId: string | null;
  count: number;
  nfts: ResolvedNftData[];
}

export async function fetchNftMarkets(params?: {
  assetPlatformId?: string;
  order?: 'market_cap_usd_desc' | 'h24_volume_usd_desc';
  perPage?: number;
  page?: number;
}): Promise<NftMarketsResponse> {
  const sp = new URLSearchParams();
  if (params?.assetPlatformId) sp.set('asset_platform_id', params.assetPlatformId);
  if (params?.order) sp.set('order', params.order);
  if (params?.perPage) sp.set('per_page', String(params.perPage));
  if (params?.page) sp.set('page', String(params.page));
  const qs = sp.toString();
  return fetchJson<NftMarketsResponse>(`/api/v1/nfts/markets${qs ? `?${qs}` : ''}`);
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

export async function fetchMemecoinsMarkets(perPage = 24): Promise<ResolvedCoinData[]> {
  const data = await fetchJson<{ coins: ResolvedCoinData[] }>(
    `/api/v1/memecoins/markets?per_page=${perPage}`,
  );
  return data.coins;
}

export interface MemecoinResolveResponse {
  query: string;
  token: MemecoinTarget;
  sourceSpec: DataSourceSpec;
  milestone: McapMilestoneInfo;
}

export function resolveMemecoin(query: string): Promise<MemecoinResolveResponse> {
  return fetchJson<MemecoinResolveResponse>(
    `/api/v1/memecoins/resolve?q=${encodeURIComponent(query)}`,
  );
}

export interface MemecoinRaidPackResponse {
  token: MemecoinTarget;
  sourceSpec: DataSourceSpec;
  count: number;
  stickers: StickerSpec[];
}

export function fetchMemecoinRaidPack(
  query: string,
  customImageUrl?: string,
): Promise<MemecoinRaidPackResponse> {
  if (customImageUrl) {
    return fetchJson<MemecoinRaidPackResponse>('/api/v1/stickers/raid-pack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, customImageUrl }),
    });
  }
  return fetchJson<MemecoinRaidPackResponse>(
    `/api/v1/stickers/raid-pack/${encodeURIComponent(query)}`,
  );
}

export function fetchMemecoinAutoMood(query: string): Promise<MemecoinAutoMoodResult> {
  return fetchJson<MemecoinAutoMoodResult>(`/api/v1/stickers/raid/${encodeURIComponent(query)}`);
}

export function fetchMemecoinFlip(left: string, right: string): Promise<MemecoinFlipBattleResult> {
  return fetchJson<MemecoinFlipBattleResult>(
    `/api/v1/stickers/flip?a=${encodeURIComponent(left)}&b=${encodeURIComponent(right)}`,
  );
}

export function fetchMemecoinMilestone(
  query: string,
  targetUsd?: number,
): Promise<MemecoinMilestoneResult> {
  const qs = targetUsd ? `?target=${encodeURIComponent(String(targetUsd))}` : '';
  return fetchJson<MemecoinMilestoneResult>(
    `/api/v1/stickers/mcap/${encodeURIComponent(query)}${qs}`,
  );
}

export interface BotStatusResponse {
  publicBaseUrl: string;
  telegram: {
    configured: boolean;
    hasOwnerUserId: boolean;
    hasWebhookSecret: boolean;
    canPublishPack: boolean;
    botUsername: string | null;
    botUrl: string | null;
    addToGroupUrl: string | null;
    commands: Array<{ command: string; description: string }>;
  };
  discord: {
    configured: boolean;
    hasApplicationId: boolean;
    inviteUrl: string | null;
    commands: Array<{ name: string; description: string }>;
  };
}

export interface BotSimulateResponse {
  ok: boolean;
  kind: 'help' | 'meme' | 'vs' | 'pack' | 'raid' | 'flip' | 'mcap' | 'raidpack';
  title: string;
  summary: string;
  imageUrl?: string;
  downloadUrl?: string;
  remixUrl?: string;
  spec?: StickerSpec;
}

export interface TelegramPublishResponse {
  ok: boolean;
  packName: string;
  title: string;
  stickerCount: number;
  installUrl: string;
  botUsername: string;
}

export interface ShareLinkResponse {
  ok: boolean;
  id: string;
  url: string;
  ogImageUrl: string;
  expiresAt: string;
  ttlDays: number;
}

export interface SharedStickerResponse {
  ok: boolean;
  id: string;
  spec: StickerSpec;
  expiresAt: string;
}

export function createShareLink(spec: StickerSpec): Promise<ShareLinkResponse> {
  return fetchJson<ShareLinkResponse>('/api/v1/shares', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spec }),
  });
}

export function fetchSharedSticker(id: string): Promise<SharedStickerResponse> {
  return fetchJson<SharedStickerResponse>(`/api/v1/shares/${encodeURIComponent(id)}`);
}

export function fetchAutoMood(nftId: string): Promise<AutoMoodResult> {
  return fetchJson<AutoMoodResult>(`/api/v1/stickers/auto-mood/${encodeURIComponent(nftId)}`);
}

export function fetchFloorBattle(leftId: string, rightId: string): Promise<FloorBattleResult> {
  return fetchJson<FloorBattleResult>(
    `/api/v1/stickers/vs?a=${encodeURIComponent(leftId)}&b=${encodeURIComponent(rightId)}`,
  );
}

export function fetchBotStatus(): Promise<BotStatusResponse> {
  return fetchJson<BotStatusResponse>('/api/v1/bots/status');
}

export function publishPackToTelegram(params: {
  name: string;
  title: string;
  userId?: string;
  stickers: StickerSpec[];
}): Promise<TelegramPublishResponse> {
  return fetchJson<TelegramPublishResponse>('/api/v1/bots/telegram/publish-pack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function simulateBotCommand(command: string): Promise<BotSimulateResponse> {
  return fetchJson<BotSimulateResponse>('/api/v1/bots/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command }),
  });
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
