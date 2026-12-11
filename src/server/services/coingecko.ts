import type {
  ResolvedCoinData,
  ResolvedGlobalData,
  ResolvedNftData,
  ResolvedOnchainData,
  ResolvedTrendingItem,
} from '../../shared/sticker/index.js';
import { TtlCache, type CacheStats } from './cache.js';

export type ActiveCoinGeckoMode = 'demo' | 'pro' | 'keyless';

export class CoinGeckoApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'CoinGeckoApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface CoinGeckoClientOptions {
  apiKey?: string;
  fetchImpl?: typeof fetch;
  cache?: TtlCache;
}

export interface SearchResultPayload {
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
  categories: Array<{
    id: string;
    name: string;
  }>;
  exchanges: Array<{
    id: string;
    name: string;
    marketType: string;
    imageUrl: string | null;
  }>;
}

export interface TrendingPayload {
  coins: ResolvedTrendingItem[];
  nfts: ResolvedTrendingItem[];
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    coinsCount: string;
    change24hUsd: number | null;
    topCoinsImages: string[];
  }>;
}

export interface NftListItem {
  id: string;
  name: string;
  symbol: string;
  assetPlatformId: string;
  contractAddress: string | null;
}

export type NftMarketsOrder =
  | 'market_cap_usd_desc'
  | 'market_cap_usd_asc'
  | 'h24_volume_usd_desc'
  | 'h24_volume_usd_asc'
  | 'h24_volume_native_desc'
  | 'h24_volume_native_asc';

export interface NftMarketsPayload {
  source: 'markets' | 'fallback';
  nfts: ResolvedNftData[];
}

const FALLBACK_ICONIC_NFT_IDS = [
  'pudgy-penguins',
  'bored-ape-yacht-club',
  'cryptopunks',
  'milady-maker',
  'mad-lads',
  'azuki',
];

export interface OnchainPoolSummary {
  id: string;
  network: string;
  address: string;
  name: string;
  baseTokenAddress: string | null;
  priceUsd: number | null;
  change24h: number | null;
  volume24hUsd: number | null;
  reserveUsd: number | null;
}

const DEMO_BASE_URL = 'https://api.coingecko.com/api/v3';
const PRO_BASE_URL = 'https://pro-api.coingecko.com/api/v3';
const GECKOTERMINAL_BASE_URL = 'https://api.geckoterminal.com/api/v2';

const TTL = {
  markets: 60_000,
  coinDetail: 90_000,
  chart: 180_000,
  nftDetail: 120_000,
  nftList: 300_000,
  search: 120_000,
  trending: 90_000,
  global: 90_000,
  onchain: 60_000,
};

function toNumberOrNull(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function parseCgErrorCode(body: unknown): { code?: number; message?: string } {
  if (!body || typeof body !== 'object') return {};
  const obj = body as Record<string, unknown>;
  const statusObj =
    obj.status && typeof obj.status === 'object' ? (obj.status as Record<string, unknown>) : obj;
  const rawCode = statusObj.error_code ?? obj.error_code;
  const rawMsg = statusObj.error_message ?? obj.error ?? obj.message;
  return {
    code: typeof rawCode === 'number' ? rawCode : undefined,
    message: typeof rawMsg === 'string' ? rawMsg : undefined,
  };
}

export const MEMECOIN_ALIASES: Record<string, string> = {
  pepe: 'pepe',
  wif: 'dogwifcoin',
  dogwifhat: 'dogwifcoin',
  bonk: 'bonk',
  doge: 'dogecoin',
  shib: 'shiba-inu',
  floki: 'floki',
  brett: 'based-brett',
  popcat: 'popcat',
  mog: 'mog-coin',
  spx: 'spx6900',
  spx6900: 'spx6900',
  fartcoin: 'fartcoin',
  pengu: 'pudgy-penguins',
  trump: 'official-trump',
  pnut: 'peanut-the-squirrel',
  neiro: 'neiro-3',
  turbo: 'turbo',
  toshi: 'toshi',
  ai16z: 'ai16z',
  virtual: 'virtual-protocol',
  giga: 'gigachad-2',
  btc: 'bitcoin',
  eth: 'ethereum',
  sol: 'solana',
};

const EVM_CA_REGEX = /^0x[a-fA-F0-9]{40}$/;
const SOLANA_CA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,48}$/;
const NETWORK_ADDRESS_REGEX =
  /^([a-z0-9_-]{2,20}):(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,48})$/i;

export function isContractAddress(raw: string): boolean {
  const s = raw.trim();
  if (EVM_CA_REGEX.test(s)) return true;
  if (SOLANA_CA_REGEX.test(s) && /[0-9]/.test(s) && /[A-Za-z]/.test(s)) return true;
  return false;
}

export function parseNetworkAddress(raw: string): { network: string; address: string } | null {
  const m = NETWORK_ADDRESS_REGEX.exec(raw.trim());
  if (!m) return null;
  return { network: m[1]!.toLowerCase(), address: m[2]! };
}

export class CoinGeckoClient {
  private readonly apiKey: string | undefined;
  private activeMode: ActiveCoinGeckoMode;
  private readonly fetchImpl: typeof fetch;
  private readonly cache: TtlCache;

  constructor(options: CoinGeckoClientOptions = {}) {
    const trimmedKey = options.apiKey?.trim();
    this.apiKey =
      trimmedKey && trimmedKey !== 'your_coingecko_api_key_here' ? trimmedKey : undefined;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.cache = options.cache ?? new TtlCache(600);
    this.activeMode = this.apiKey ? 'pro' : 'keyless';
  }

  getActiveMode(): ActiveCoinGeckoMode {
    return this.activeMode;
  }

  getCacheStats(): CacheStats {
    return this.cache.stats();
  }

  private buildRequest(
    path: string,
    query: Record<string, string | number | boolean | undefined>,
    mode: ActiveCoinGeckoMode,
  ): { url: string; headers: Record<string, string> } {
    const isOnchain = path.startsWith('/onchain/');
    let baseUrl: string;
    let effectivePath = path;

    if (mode === 'keyless' && isOnchain) {
      baseUrl = GECKOTERMINAL_BASE_URL;
      effectivePath = path.replace(/^\/onchain/, '');
    } else if (mode === 'pro') {
      baseUrl = PRO_BASE_URL;
    } else {
      baseUrl = DEMO_BASE_URL;
    }

    const url = new URL(`${baseUrl}${effectivePath}`);
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (mode === 'pro' && this.apiKey) {
      headers['x-cg-pro-api-key'] = this.apiKey;
    } else if (mode === 'demo' && this.apiKey) {
      headers['x-cg-demo-api-key'] = this.apiKey;
    }

    return { url: url.toString(), headers };
  }

  private async requestJson<T>(
    path: string,
    query: Record<string, string | number | boolean | undefined> = {},
    allowModeSwitch = true,
  ): Promise<T> {
    const requestMode = this.activeMode;
    const { url, headers } = this.buildRequest(path, query, requestMode);

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        headers,
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      throw new CoinGeckoApiError(
        504,
        'COINGECKO_NETWORK_ERROR',
        `Unable to reach CoinGecko API: ${error instanceof Error ? error.message : 'network error'}`,
      );
    }

    if (response.ok) {
      return (await response.json()) as T;
    }

    let errorBody: unknown;
    try {
      errorBody = await response.json();
    } catch {
      errorBody = undefined;
    }

    const parsed = parseCgErrorCode(errorBody);
    const msgLower = parsed.message?.toLowerCase() ?? '';

    // Automatic Pro <-> Demo endpoint fallback if key belongs to the other CoinGecko host,
    // safe even when multiple startup requests race concurrently.
    if (allowModeSwitch && this.apiKey) {
      const needsDemo =
        requestMode === 'pro' &&
        (parsed.code === 10011 ||
          (msgLower.includes('demo') && msgLower.includes('api.coingecko.com')));
      if (needsDemo) {
        this.activeMode = 'demo';
        return this.requestJson<T>(path, query, false);
      }

      const needsPro =
        requestMode === 'demo' &&
        (parsed.code === 10010 || msgLower.includes('pro-api.coingecko.com'));
      if (needsPro) {
        this.activeMode = 'pro';
        return this.requestJson<T>(path, query, false);
      }
    }

    if (response.status === 429) {
      throw new CoinGeckoApiError(
        429,
        'COINGECKO_RATE_LIMITED',
        'CoinGecko API rate limit reached. Please retry shortly.',
      );
    }

    if (response.status === 404) {
      throw new CoinGeckoApiError(
        404,
        'ASSET_NOT_FOUND',
        parsed.message ?? `CoinGecko resource not found for ${path}`,
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new CoinGeckoApiError(
        response.status,
        'COINGECKO_AUTH_ERROR',
        parsed.message ?? 'CoinGecko authentication failed or endpoint requires a higher plan.',
      );
    }

    throw new CoinGeckoApiError(
      response.status >= 500 ? 502 : response.status,
      'COINGECKO_UPSTREAM_ERROR',
      parsed.message ?? `CoinGecko returned HTTP ${response.status}`,
    );
  }

  async ping(): Promise<{ ok: boolean; geckoSays?: string; mode: ActiveCoinGeckoMode }> {
    const data = await this.cache.getOrLoad('ping', 30_000, () =>
      this.requestJson<{ gecko_says?: string }>('/ping'),
    );
    return { ok: true, geckoSays: data.gecko_says, mode: this.activeMode };
  }

  async search(query: string): Promise<SearchResultPayload> {
    const trimmed = query.trim();
    if (!trimmed) {
      return { coins: [], nfts: [], categories: [], exchanges: [] };
    }

    return this.cache.getOrLoad(`search:${trimmed.toLowerCase()}`, TTL.search, async () => {
      interface RawSearch {
        coins?: Array<{
          id: string;
          name: string;
          symbol: string;
          market_cap_rank?: number | null;
          large?: string;
          thumb?: string;
        }>;
        nfts?: Array<{
          id: string;
          name: string;
          symbol?: string;
          thumb?: string;
        }>;
        categories?: Array<{ id: string; name: string }>;
        exchanges?: Array<{
          id: string;
          name: string;
          market_type?: string;
          large?: string;
          thumb?: string;
        }>;
      }

      const raw = await this.requestJson<RawSearch>('/search', { query: trimmed });
      return {
        coins: (raw.coins ?? []).slice(0, 15).map((c) => ({
          id: c.id,
          name: c.name,
          symbol: c.symbol,
          rank: c.market_cap_rank ?? null,
          imageUrl: c.large ?? c.thumb ?? null,
        })),
        nfts: (raw.nfts ?? []).slice(0, 12).map((n) => ({
          id: n.id,
          name: n.name,
          symbol: n.symbol ?? 'NFT',
          imageUrl: n.thumb ?? null,
        })),
        categories: (raw.categories ?? []).slice(0, 8).map((cat) => ({
          id: String(cat.id),
          name: cat.name,
        })),
        exchanges: (raw.exchanges ?? []).slice(0, 8).map((ex) => ({
          id: ex.id,
          name: ex.name,
          marketType: ex.market_type ?? 'spot',
          imageUrl: ex.large ?? ex.thumb ?? null,
        })),
      };
    });
  }

  async getCoinsMarkets(params: {
    vsCurrency?: string;
    ids?: string[];
    category?: string;
    order?: string;
    perPage?: number;
    page?: number;
    sparkline?: boolean;
  }): Promise<ResolvedCoinData[]> {
    const vsCurrency = (params.vsCurrency ?? 'usd').toLowerCase();
    const sortedIds = params.ids?.length
      ? [...new Set(params.ids.map((id) => id.trim().toLowerCase()).filter(Boolean))].sort()
      : [];
    const perPage = Math.min(250, Math.max(1, params.perPage ?? 20));
    const page = Math.max(1, params.page ?? 1);
    const sparkline = params.sparkline ?? true;

    const cacheKey = `markets:${vsCurrency}:${sortedIds.join(',')}:${params.category ?? ''}:${params.order ?? 'market_cap_desc'}:${perPage}:${page}:${sparkline}`;

    return this.cache.getOrLoad(cacheKey, TTL.markets, async () => {
      interface RawMarketCoin {
        id: string;
        symbol: string;
        name: string;
        image?: string | null;
        current_price?: number | null;
        market_cap?: number | null;
        market_cap_rank?: number | null;
        total_volume?: number | null;
        price_change_percentage_24h?: number | null;
        price_change_percentage_24h_in_currency?: number | null;
        price_change_percentage_7d_in_currency?: number | null;
        ath_change_percentage?: number | null;
        circulating_supply?: number | null;
        last_updated?: string | null;
        sparkline_in_7d?: { price?: number[] };
      }

      const raw = await this.requestJson<RawMarketCoin[]>('/coins/markets', {
        vs_currency: vsCurrency,
        ids: sortedIds.length > 0 ? sortedIds.join(',') : undefined,
        category: params.category,
        order: params.order ?? 'market_cap_desc',
        per_page: perPage,
        page,
        sparkline,
        price_change_percentage: '24h,7d',
      });

      return raw.map((coin) => ({
        kind: 'coin',
        id: coin.id,
        name: coin.name,
        symbol: coin.symbol,
        vsCurrency,
        imageUrl: coin.image ?? null,
        currentPrice: toNumberOrNull(coin.current_price),
        priceChange24h:
          toNumberOrNull(coin.price_change_percentage_24h_in_currency) ??
          toNumberOrNull(coin.price_change_percentage_24h),
        priceChange7d: toNumberOrNull(coin.price_change_percentage_7d_in_currency),
        marketCap: toNumberOrNull(coin.market_cap),
        marketCapRank: coin.market_cap_rank ?? null,
        volume24h: toNumberOrNull(coin.total_volume),
        athChangePercentage: toNumberOrNull(coin.ath_change_percentage),
        circulatingSupply: toNumberOrNull(coin.circulating_supply),
        sparkline7d: Array.isArray(coin.sparkline_in_7d?.price) ? coin.sparkline_in_7d.price : [],
        lastUpdated: coin.last_updated ?? null,
      }));
    });
  }

  async getCoinById(id: string, vsCurrency = 'usd'): Promise<ResolvedCoinData> {
    const normalizedId = id.trim().toLowerCase();
    const cur = vsCurrency.toLowerCase();

    const marketResults = await this.getCoinsMarkets({
      ids: [normalizedId],
      vsCurrency: cur,
      perPage: 1,
      sparkline: true,
    });

    if (marketResults[0]) {
      return marketResults[0];
    }

    return this.cache.getOrLoad(`coin:${normalizedId}:${cur}`, TTL.coinDetail, async () => {
      interface RawCoinDetail {
        id: string;
        symbol: string;
        name: string;
        image?: { large?: string; small?: string; thumb?: string };
        market_cap_rank?: number | null;
        last_updated?: string | null;
        market_data?: {
          current_price?: Record<string, number>;
          market_cap?: Record<string, number>;
          total_volume?: Record<string, number>;
          price_change_percentage_24h_in_currency?: Record<string, number>;
          price_change_percentage_7d_in_currency?: Record<string, number>;
          price_change_percentage_24h?: number;
          ath_change_percentage?: Record<string, number>;
          circulating_supply?: number;
          sparkline_7d?: { price?: number[] };
        };
      }

      const raw = await this.requestJson<RawCoinDetail>(
        `/coins/${encodeURIComponent(normalizedId)}`,
        {
          localization: false,
          tickers: false,
          community_data: false,
          developer_data: false,
          sparkline: true,
        },
      );

      const md = raw.market_data;
      return {
        kind: 'coin',
        id: raw.id,
        name: raw.name,
        symbol: raw.symbol,
        vsCurrency: cur,
        imageUrl: raw.image?.large ?? raw.image?.small ?? raw.image?.thumb ?? null,
        currentPrice: toNumberOrNull(md?.current_price?.[cur]),
        priceChange24h:
          toNumberOrNull(md?.price_change_percentage_24h_in_currency?.[cur]) ??
          toNumberOrNull(md?.price_change_percentage_24h),
        priceChange7d: toNumberOrNull(md?.price_change_percentage_7d_in_currency?.[cur]),
        marketCap: toNumberOrNull(md?.market_cap?.[cur]),
        marketCapRank: raw.market_cap_rank ?? null,
        volume24h: toNumberOrNull(md?.total_volume?.[cur]),
        athChangePercentage: toNumberOrNull(md?.ath_change_percentage?.[cur]),
        circulatingSupply: toNumberOrNull(md?.circulating_supply),
        sparkline7d: md?.sparkline_7d?.price ?? [],
        lastUpdated: raw.last_updated ?? null,
      };
    });
  }

  async getCoinMarketChart(
    id: string,
    vsCurrency = 'usd',
    days: string | number = 7,
  ): Promise<{ prices: Array<[number, number]> }> {
    const normalizedId = id.trim().toLowerCase();
    const cur = vsCurrency.toLowerCase();
    return this.cache.getOrLoad(`chart:${normalizedId}:${cur}:${days}`, TTL.chart, async () => {
      const raw = await this.requestJson<{ prices?: Array<[number, number]> }>(
        `/coins/${encodeURIComponent(normalizedId)}/market_chart`,
        {
          vs_currency: cur,
          days,
        },
      );
      return { prices: raw.prices ?? [] };
    });
  }

  async getNftsMarkets(
    params: {
      assetPlatformId?: string;
      order?: NftMarketsOrder;
      perPage?: number;
      page?: number;
    } = {},
  ): Promise<NftMarketsPayload> {
    const assetPlatformId = params.assetPlatformId?.trim().toLowerCase() || undefined;
    const order: NftMarketsOrder = params.order ?? 'market_cap_usd_desc';
    const perPage = Math.min(250, Math.max(1, params.perPage ?? 24));
    const page = Math.max(1, params.page ?? 1);

    const cacheKey = `nfts-markets:${this.activeMode}:${assetPlatformId ?? 'all'}:${order}:${perPage}:${page}`;

    return this.cache.getOrLoad(cacheKey, TTL.nftDetail, async () => {
      interface RawNftMarketEntry {
        id: string;
        name: string;
        symbol?: string | null;
        asset_platform_id?: string | null;
        image?: { small_2x?: string | null; small?: string | null };
        native_currency_symbol?: string | null;
        floor_price?: { native_currency?: number | null; usd?: number | null };
        market_cap?: { usd?: number | null };
        volume_24h?: { usd?: number | null };
        floor_price_in_usd_24h_percentage_change?: number | null;
        floor_price_24h_percentage_change?: {
          usd?: number | null;
          native_currency?: number | null;
        };
        number_of_unique_addresses?: number | null;
        total_supply?: number | null;
      }

      try {
        const raw = await this.requestJson<RawNftMarketEntry[]>('/nfts/markets', {
          asset_platform_id: assetPlatformId,
          order,
          per_page: perPage,
          page,
        });

        const nfts: ResolvedNftData[] = raw.map((item) => ({
          kind: 'nft',
          id: item.id,
          name: item.name,
          symbol: item.symbol ?? 'NFT',
          platform: item.asset_platform_id ?? assetPlatformId ?? 'ethereum',
          imageUrl: item.image?.small_2x ?? item.image?.small ?? null,
          bannerUrl: null,
          nativeCurrencySymbol: (item.native_currency_symbol ?? 'ETH').toUpperCase(),
          floorPriceNative: toNumberOrNull(item.floor_price?.native_currency),
          floorPriceUsd: toNumberOrNull(item.floor_price?.usd),
          floorChange24hUsd:
            toNumberOrNull(item.floor_price_24h_percentage_change?.usd) ??
            toNumberOrNull(item.floor_price_in_usd_24h_percentage_change),
          floorChange7dUsd: null,
          marketCapUsd: toNumberOrNull(item.market_cap?.usd),
          marketCapRank: null,
          volume24hUsd: toNumberOrNull(item.volume_24h?.usd),
          uniqueAddresses: toNumberOrNull(item.number_of_unique_addresses),
          totalSupply: toNumberOrNull(item.total_supply),
        }));

        return { source: 'markets', nfts };
      } catch (err) {
        // Gracefully fall back to curated live collection details on Demo/Keyless plans
        if (
          err instanceof CoinGeckoApiError &&
          (err.status === 401 || err.status === 403 || err.status === 404 || err.status === 400)
        ) {
          if (page > 1) return { source: 'fallback', nfts: [] };
          const settled = await Promise.allSettled(
            FALLBACK_ICONIC_NFT_IDS.map((id) => this.getNftById(id)),
          );
          const hydrated = settled
            .filter((r): r is PromiseFulfilledResult<ResolvedNftData> => r.status === 'fulfilled')
            .map((r) => r.value)
            .filter((nft) => !assetPlatformId || nft.platform.toLowerCase() === assetPlatformId);
          return { source: 'fallback', nfts: hydrated };
        }
        throw err;
      }
    });
  }

  async getNftsList(params: { perPage?: number; page?: number } = {}): Promise<NftListItem[]> {
    const perPage = Math.min(250, Math.max(1, params.perPage ?? 40));
    const page = Math.max(1, params.page ?? 1);
    return this.cache.getOrLoad(`nfts-list:${perPage}:${page}`, TTL.nftList, async () => {
      interface RawNftListEntry {
        id: string;
        name: string;
        symbol?: string | null;
        asset_platform_id?: string | null;
        contract_address?: string | null;
      }
      const raw = await this.requestJson<RawNftListEntry[]>('/nfts/list', {
        per_page: perPage,
        page,
      });
      return raw.map((item) => ({
        id: item.id,
        name: item.name,
        symbol: item.symbol ?? 'NFT',
        assetPlatformId: item.asset_platform_id ?? 'ethereum',
        contractAddress: item.contract_address ?? null,
      }));
    });
  }

  async getNftById(id: string): Promise<ResolvedNftData> {
    const normalizedId = id.trim().toLowerCase();
    return this.cache.getOrLoad(`nft:${normalizedId}`, TTL.nftDetail, async () => {
      interface RawNftDetail {
        id: string;
        name: string;
        symbol?: string | null;
        asset_platform_id?: string | null;
        image?: { small_2x?: string | null; small?: string | null };
        banner_image?: string | null;
        native_currency_symbol?: string | null;
        market_cap_rank?: number | null;
        floor_price?: { native_currency?: number | null; usd?: number | null };
        market_cap?: { usd?: number | null };
        volume_24h?: { usd?: number | null };
        floor_price_in_usd_24h_percentage_change?: number | null;
        floor_price_24h_percentage_change?: { usd?: number | null };
        floor_price_7d_percentage_change?: { usd?: number | null };
        number_of_unique_addresses?: number | null;
        total_supply?: number | null;
      }

      const raw = await this.requestJson<RawNftDetail>(`/nfts/${encodeURIComponent(normalizedId)}`);

      return {
        kind: 'nft',
        id: raw.id,
        name: raw.name,
        symbol: raw.symbol ?? 'NFT',
        platform: raw.asset_platform_id ?? 'ethereum',
        imageUrl: raw.image?.small_2x ?? raw.image?.small ?? null,
        bannerUrl: raw.banner_image ?? null,
        nativeCurrencySymbol: (raw.native_currency_symbol ?? 'ETH').toUpperCase(),
        floorPriceNative: toNumberOrNull(raw.floor_price?.native_currency),
        floorPriceUsd: toNumberOrNull(raw.floor_price?.usd),
        floorChange24hUsd:
          toNumberOrNull(raw.floor_price_24h_percentage_change?.usd) ??
          toNumberOrNull(raw.floor_price_in_usd_24h_percentage_change),
        floorChange7dUsd: toNumberOrNull(raw.floor_price_7d_percentage_change?.usd),
        marketCapUsd: toNumberOrNull(raw.market_cap?.usd),
        marketCapRank: raw.market_cap_rank ?? null,
        volume24hUsd: toNumberOrNull(raw.volume_24h?.usd),
        uniqueAddresses: toNumberOrNull(raw.number_of_unique_addresses),
        totalSupply: toNumberOrNull(raw.total_supply),
      };
    });
  }

  async getTrending(): Promise<TrendingPayload> {
    return this.cache.getOrLoad('trending', TTL.trending, async () => {
      interface RawTrending {
        coins?: Array<{
          item: {
            id: string;
            name: string;
            symbol: string;
            large?: string;
            small?: string;
            thumb?: string;
            score?: number;
            data?: {
              price?: number;
              price_change_percentage_24h?: Record<string, number>;
            };
          };
        }>;
        nfts?: Array<{
          id: string;
          name: string;
          symbol?: string;
          thumb?: string;
          floor_price_24h_percentage_change?: number;
          data?: {
            floor_price?: string;
            floor_price_in_usd_24h_percentage_change?: string;
          };
        }>;
        categories?: Array<{
          id: number | string;
          name: string;
          slug: string;
          coins_count?: string;
          top_3_coins_images?: string[];
          data?: {
            market_cap_change_percentage_24h?: Record<string, number>;
          };
        }>;
      }

      const raw = await this.requestJson<RawTrending>('/search/trending');

      const coins: ResolvedTrendingItem[] = (raw.coins ?? []).map((entry, idx) => {
        const priceNum = entry.item.data?.price;
        const formattedPrice =
          typeof priceNum === 'number'
            ? priceNum >= 1
              ? `$${priceNum.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
              : `$${priceNum.toFixed(6).replace(/0+$/, '')}`
            : '—';

        return {
          id: entry.item.id,
          name: entry.item.name,
          symbol: entry.item.symbol,
          imageUrl: entry.item.large ?? entry.item.small ?? entry.item.thumb ?? null,
          priceLabel: formattedPrice,
          change24h: toNumberOrNull(entry.item.data?.price_change_percentage_24h?.usd),
          rank: (entry.item.score ?? idx) + 1,
        };
      });

      const nfts: ResolvedTrendingItem[] = (raw.nfts ?? []).map((item, idx) => ({
        id: item.id,
        name: item.name,
        symbol: item.symbol ?? 'NFT',
        imageUrl: item.thumb ?? null,
        priceLabel: item.data?.floor_price ?? '—',
        change24h:
          toNumberOrNull(item.data?.floor_price_in_usd_24h_percentage_change) ??
          toNumberOrNull(item.floor_price_24h_percentage_change),
        rank: idx + 1,
      }));

      const categories = (raw.categories ?? []).map((cat) => ({
        id: String(cat.id),
        name: cat.name,
        slug: cat.slug,
        coinsCount: String(cat.coins_count ?? ''),
        change24hUsd: toNumberOrNull(cat.data?.market_cap_change_percentage_24h?.usd),
        topCoinsImages: cat.top_3_coins_images ?? [],
      }));

      return { coins, nfts, categories };
    });
  }

  async getGlobal(): Promise<ResolvedGlobalData> {
    return this.cache.getOrLoad('global', TTL.global, async () => {
      interface RawGlobal {
        data?: {
          active_cryptocurrencies?: number;
          total_market_cap?: Record<string, number>;
          total_volume?: Record<string, number>;
          market_cap_percentage?: Record<string, number>;
          market_cap_change_percentage_24h_usd?: number;
          fear_and_greed_index?: { value: number; sentiment: string };
        };
      }

      const raw = await this.requestJson<RawGlobal>('/global');
      const d = raw.data;

      return {
        kind: 'global',
        totalMarketCapUsd: toNumberOrNull(d?.total_market_cap?.usd),
        totalVolume24hUsd: toNumberOrNull(d?.total_volume?.usd),
        marketCapChange24hUsd: toNumberOrNull(d?.market_cap_change_percentage_24h_usd),
        btcDominance: toNumberOrNull(d?.market_cap_percentage?.btc),
        ethDominance: toNumberOrNull(d?.market_cap_percentage?.eth),
        activeCryptocurrencies: toNumberOrNull(d?.active_cryptocurrencies),
        fearAndGreed: d?.fear_and_greed_index
          ? {
              value: d.fear_and_greed_index.value,
              sentiment: d.fear_and_greed_index.sentiment,
            }
          : null,
      };
    });
  }

  async searchOnchainPools(query: string): Promise<OnchainPoolSummary[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    return this.cache.getOrLoad(
      `onchain-search:${trimmed.toLowerCase()}`,
      TTL.onchain,
      async () => {
        interface RawOnchainSearch {
          data?: Array<{
            id: string;
            attributes?: {
              address?: string;
              name?: string;
              base_token_price_usd?: string;
              price_change_percentage?: { h24?: string };
              volume_usd?: { h24?: string };
              reserve_in_usd?: string;
            };
            relationships?: {
              base_token?: { data?: { id?: string } };
            };
          }>;
        }

        const raw = await this.requestJson<RawOnchainSearch>('/onchain/search/pools', {
          query: trimmed,
        });

        return (raw.data ?? []).slice(0, 12).map((pool) => {
          const [network = 'eth'] = pool.id.split('_');
          const baseTokenId = pool.relationships?.base_token?.data?.id ?? '';
          const baseTokenAddress = baseTokenId.includes('_')
            ? baseTokenId.slice(baseTokenId.indexOf('_') + 1)
            : null;
          return {
            id: pool.id,
            network,
            address: pool.attributes?.address ?? '',
            name: pool.attributes?.name ?? pool.id,
            baseTokenAddress,
            priceUsd: toNumberOrNull(pool.attributes?.base_token_price_usd),
            change24h: toNumberOrNull(pool.attributes?.price_change_percentage?.h24),
            volume24hUsd: toNumberOrNull(pool.attributes?.volume_usd?.h24),
            reserveUsd: toNumberOrNull(pool.attributes?.reserve_in_usd),
          };
        });
      },
    );
  }

  async getOnchainToken(network: string, address: string): Promise<ResolvedOnchainData> {
    const net = network.trim().toLowerCase();
    const addr = address.trim();
    return this.cache.getOrLoad(
      `onchain-token:${net}:${addr.toLowerCase()}`,
      TTL.onchain,
      async () => {
        interface RawOnchainToken {
          data?: {
            attributes?: {
              name?: string;
              symbol?: string;
              image_url?: string | null;
              price_usd?: string | null;
              volume_usd?: { h24?: string | null };
              market_cap_usd?: string | null;
              fdv_usd?: string | null;
            };
          };
          included?: Array<{
            type?: string;
            attributes?: {
              price_change_percentage?: { h24?: string | null };
              volume_usd?: { h24?: string | null };
              base_token_price_usd?: string | null;
            };
          }>;
        }

        const raw = await this.requestJson<RawOnchainToken>(
          `/onchain/networks/${encodeURIComponent(net)}/tokens/${encodeURIComponent(addr)}`,
          { include: 'top_pools' },
        );
        const attrs = raw.data?.attributes;
        const topPool = raw.included?.find((item) => item.type === 'pool')?.attributes;

        return {
          kind: 'onchain',
          network: net,
          address: addr,
          name: attrs?.name ?? addr.slice(0, 10),
          symbol: attrs?.symbol ?? 'TOKEN',
          imageUrl: attrs?.image_url && attrs.image_url !== 'missing.png' ? attrs.image_url : null,
          priceUsd:
            toNumberOrNull(attrs?.price_usd) ?? toNumberOrNull(topPool?.base_token_price_usd),
          priceChange24h: toNumberOrNull(topPool?.price_change_percentage?.h24),
          volume24hUsd:
            toNumberOrNull(attrs?.volume_usd?.h24) ?? toNumberOrNull(topPool?.volume_usd?.h24),
          marketCapUsd: toNumberOrNull(attrs?.market_cap_usd) ?? toNumberOrNull(attrs?.fdv_usd),
        };
      },
    );
  }

  /**
   * Resolves any memecoin query:
   * - Explicit `network:address` (e.g. `solana:EKpQG...` or `base:0x...`)
   * - Raw Solana or EVM Contract Address (CA) via GeckoTerminal pool + token lookup
   * - Ticker / alias (`$PEPE`, `wif`, `bonk`, `spx6900`, `dogecoin`, etc.) via CoinGecko
   * - Fallback to GeckoTerminal DEX search for brand-new unlisted memecoins
   */
  /**
   * Solana SPL mint address for a CoinGecko coin, from the coin's `platforms.solana` entry.
   * Returns null when the coin has no Solana deployment.
   */
  async getSolanaMint(id: string): Promise<string | null> {
    const normalizedId = id.trim().toLowerCase();
    return this.cache.getOrLoad(`coin-solana-mint:${normalizedId}`, TTL.coinDetail, async () => {
      interface RawCoinPlatforms {
        platforms?: Record<string, string | null>;
        detail_platforms?: Record<string, { contract_address?: string | null } | null>;
      }
      const raw = await this.requestJson<RawCoinPlatforms>(
        `/coins/${encodeURIComponent(normalizedId)}`,
        {
          localization: false,
          tickers: false,
          market_data: false,
          community_data: false,
          developer_data: false,
          sparkline: false,
        },
      );
      const mint =
        raw.detail_platforms?.solana?.contract_address?.trim() ||
        raw.platforms?.solana?.trim() ||
        '';
      return mint || null;
    });
  }

  async resolveMemecoinTarget(rawQuery: string): Promise<ResolvedCoinData | ResolvedOnchainData> {
    const cleaned = rawQuery.trim().replace(/^\$+/, '').trim();
    if (!cleaned) {
      throw new CoinGeckoApiError(
        400,
        'MISSING_QUERY',
        'Enter a memecoin ticker or contract address.',
      );
    }

    const explicitNetAddr = parseNetworkAddress(cleaned);
    if (explicitNetAddr) {
      const token = await this.getOnchainToken(explicitNetAddr.network, explicitNetAddr.address);
      if (token.priceChange24h === null) {
        const pools = await this.searchOnchainPools(explicitNetAddr.address).catch(() => []);
        const matched =
          pools.find((p) => p.network === explicitNetAddr.network) ?? pools[0] ?? null;
        if (matched && matched.change24h !== null) {
          return { ...token, priceChange24h: matched.change24h };
        }
      }
      return token;
    }

    if (isContractAddress(cleaned)) {
      const pools = await this.searchOnchainPools(cleaned).catch(() => []);
      const bestPool = pools[0];
      if (bestPool) {
        const targetAddr =
          bestPool.baseTokenAddress &&
          bestPool.baseTokenAddress.toLowerCase() === cleaned.toLowerCase()
            ? bestPool.baseTokenAddress
            : bestPool.baseTokenAddress || cleaned;
        try {
          const token = await this.getOnchainToken(bestPool.network, targetAddr);
          return {
            ...token,
            priceUsd: token.priceUsd ?? bestPool.priceUsd,
            priceChange24h: token.priceChange24h ?? bestPool.change24h,
            volume24hUsd: token.volume24hUsd ?? bestPool.volume24hUsd,
          };
        } catch {
          // If the token endpoint fails for a pool address, fall back to direct CA on pool's network
          try {
            const direct = await this.getOnchainToken(bestPool.network, cleaned);
            return {
              ...direct,
              priceUsd: direct.priceUsd ?? bestPool.priceUsd,
              priceChange24h: direct.priceChange24h ?? bestPool.change24h,
              volume24hUsd: direct.volume24hUsd ?? bestPool.volume24hUsd,
            };
          } catch {
            // Synthesize directly from pool summary if token endpoint is unavailable
            const baseName = bestPool.name.split('/')[0]?.trim() || cleaned.slice(0, 10);
            return {
              kind: 'onchain',
              network: bestPool.network,
              address: targetAddr,
              name: baseName,
              symbol: baseName.toUpperCase().slice(0, 10),
              imageUrl: null,
              priceUsd: bestPool.priceUsd,
              priceChange24h: bestPool.change24h,
              volume24hUsd: bestPool.volume24hUsd,
              marketCapUsd: bestPool.reserveUsd,
            };
          }
        }
      }

      // Direct network fallback if search pools didn't index it yet
      const candidateNetworks = EVM_CA_REGEX.test(cleaned)
        ? ['base', 'eth', 'bsc', 'arbitrum']
        : ['solana'];
      for (const net of candidateNetworks) {
        try {
          return await this.getOnchainToken(net, cleaned);
        } catch {
          // try next network
        }
      }

      throw new CoinGeckoApiError(
        404,
        'ASSET_NOT_FOUND',
        `No active DEX pool or token found for contract ${cleaned.slice(0, 12)}…`,
      );
    }

    const lower = cleaned.toLowerCase();
    const aliased = MEMECOIN_ALIASES[lower] ?? lower.replace(/\s+/g, '-');

    try {
      return await this.getCoinById(aliased);
    } catch (err) {
      if (!(err instanceof CoinGeckoApiError && err.status === 404)) {
        throw err;
      }
    }

    const searchRes = await this.search(cleaned);
    const exactSymbolMatch = searchRes.coins.find((c) => c.symbol.toLowerCase() === lower);
    const bestCoin = exactSymbolMatch ?? searchRes.coins[0];
    if (bestCoin) {
      return this.getCoinById(bestCoin.id);
    }

    // Final fallback: check GeckoTerminal DEX pools for fresh unlisted tickers
    const dexPools = await this.searchOnchainPools(cleaned).catch(() => []);
    const topPool = dexPools[0];
    if (topPool && topPool.baseTokenAddress) {
      const token = await this.getOnchainToken(topPool.network, topPool.baseTokenAddress);
      return {
        ...token,
        priceUsd: token.priceUsd ?? topPool.priceUsd,
        priceChange24h: token.priceChange24h ?? topPool.change24h,
        volume24hUsd: token.volume24hUsd ?? topPool.volume24hUsd,
      };
    }

    throw new CoinGeckoApiError(
      404,
      'ASSET_NOT_FOUND',
      `Could not find memecoin or token "${cleaned}" on CoinGecko or GeckoTerminal.`,
    );
  }
}
