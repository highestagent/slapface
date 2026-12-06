/**
 * Shared MCP test harness: an in-process SlapFace API (real Hono app, real sticker engine,
 * real rasterizer) backed by a mocked CoinGecko/GeckoTerminal upstream and an in-memory
 * share store — so tests never hit the network or a real Blob store.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { vi } from 'vitest';
import { createApp } from '../../server/app.js';
import { CoinGeckoClient } from '../../server/services/coingecko.js';
import { ImageProxyService } from '../../server/services/image-proxy.js';
import { MemoryShareStore } from '../../server/services/share-store.js';
import { SlapFaceClient, type FetchLike } from '../api/index.js';
import type { FileSink } from '../context.js';
import { createSlapFaceMcpServer } from '../server.js';

export const TEST_BASE_URL = 'https://slapface.test';
export const SOLANA_CA = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm';
export const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const MARKET_COINS = [
  {
    id: 'pepe',
    symbol: 'pepe',
    name: 'Pepe',
    image: null,
    current_price: 0.000018,
    market_cap: 7_500_000_000,
    market_cap_rank: 22,
    total_volume: 1_900_000_000,
    price_change_percentage_24h: 18.4,
    sparkline_in_7d: { price: [0.000014, 0.000016, 0.000018] },
  },
  {
    id: 'dogwifcoin',
    symbol: 'wif',
    name: 'dogwifhat',
    image: null,
    current_price: 2.1,
    market_cap: 2_100_000_000,
    market_cap_rank: 45,
    total_volume: 420_000_000,
    price_change_percentage_24h: -6.2,
    sparkline_in_7d: { price: [2.4, 2.25, 2.1] },
  },
];

function coinDetail(c: (typeof MARKET_COINS)[number], change7d: number) {
  return {
    id: c.id,
    symbol: c.symbol,
    name: c.name,
    market_cap_rank: c.market_cap_rank,
    image: { large: null },
    market_data: {
      current_price: { usd: c.current_price },
      market_cap: { usd: c.market_cap },
      total_volume: { usd: c.total_volume },
      price_change_percentage_24h: c.price_change_percentage_24h,
      price_change_percentage_7d: change7d,
      sparkline_7d: { price: c.sparkline_in_7d.price },
    },
  };
}

function nftDetail(
  id: string,
  name: string,
  symbol: string,
  floorUsd: number,
  change24h: number,
  rank: number,
) {
  return {
    id,
    name,
    symbol,
    asset_platform_id: 'ethereum',
    image: { small_2x: null, small: null },
    banner_image: null,
    native_currency_symbol: 'ETH',
    market_cap_rank: rank,
    floor_price: { native_currency: floorUsd / 3400, usd: floorUsd },
    market_cap: { usd: floorUsd * 9000 },
    volume_24h: { usd: 500_000 },
    floor_price_24h_percentage_change: { usd: change24h },
    floor_price_7d_percentage_change: { usd: change24h / 2 },
    number_of_unique_addresses: 5000,
    total_supply: 9000,
  };
}

/** Mocked CoinGecko + GeckoTerminal upstream covering every route the MCP tools touch. */
export function createMockUpstreamFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes('/ping')) return json({ gecko_says: '(V3) To the Moon!' });

    if (url.includes('/search/trending')) {
      return json({
        coins: [
          {
            item: {
              id: 'pepe',
              name: 'Pepe',
              symbol: 'PEPE',
              score: 0,
              data: { price: 0.000018, price_change_percentage_24h: { usd: 18.4 } },
            },
          },
        ],
        nfts: [],
        categories: [],
      });
    }

    if (url.includes('/search/pools')) {
      return json({
        data: [
          {
            id: 'solana_pool123',
            attributes: {
              address: 'pool123',
              name: 'WIF / SOL',
              base_token_price_usd: '2.10',
              price_change_percentage: { h24: '24.5' },
              volume_usd: { h24: '52000000' },
              reserve_in_usd: '12000000',
            },
            relationships: { base_token: { data: { id: `solana_${SOLANA_CA}` } } },
          },
        ],
      });
    }

    if (url.includes(`/networks/solana/tokens/${SOLANA_CA}`)) {
      return json({
        data: {
          attributes: {
            name: 'dogwifhat',
            symbol: 'WIF',
            image_url: null,
            price_usd: '2.10',
            volume_usd: { h24: '52000000' },
            market_cap_usd: '75000000',
            fdv_usd: '75000000',
          },
        },
        included: [{ type: 'pool', attributes: { price_change_percentage: { h24: '24.5' } } }],
      });
    }

    if (url.includes('/search?')) {
      return json({
        coins: [{ id: 'pepe', name: 'Pepe', symbol: 'PEPE', market_cap_rank: 22 }],
        nfts: [{ id: 'pudgy-penguins', name: 'Pudgy Penguins', symbol: 'PPG' }],
        categories: [],
        exchanges: [],
      });
    }

    if (url.includes('/coins/markets')) {
      const ids = new URL(url).searchParams.get('ids');
      const coins = ids ? MARKET_COINS.filter((c) => ids.split(',').includes(c.id)) : MARKET_COINS;
      return json(coins);
    }

    if (url.includes('/coins/pepe')) return json(coinDetail(MARKET_COINS[0]!, 31.2));
    if (url.includes('/coins/dogwifcoin')) return json(coinDetail(MARKET_COINS[1]!, -11.5));

    if (url.includes('/nfts/pudgy-penguins')) {
      return json(nftDetail('pudgy-penguins', 'Pudgy Penguins', 'PPG', 39_160, 4.18, 3));
    }
    if (url.includes('/nfts/bored-ape-yacht-club')) {
      return json(
        nftDetail('bored-ape-yacht-club', 'Bored Ape Yacht Club', 'BAYC', 18_500, -14.2, 2),
      );
    }

    return json({ error: 'Not found' }, 404);
  });
}

export interface TestApi {
  app: ReturnType<typeof createApp>;
  client: SlapFaceClient;
  upstream: ReturnType<typeof createMockUpstreamFetch>;
  /** Adapter that routes `fetch` calls into the in-process Hono app. */
  fetch: FetchLike;
}

export function createTestApi(options: { baseUrl?: string } = {}): TestApi {
  const upstream = createMockUpstreamFetch();
  const fetchImpl = upstream as unknown as typeof fetch;
  const app = createApp({
    coingecko: new CoinGeckoClient({ fetchImpl }),
    imageProxy: new ImageProxyService({ fetchImpl }),
    shareStore: new MemoryShareStore({ ttlDays: 14, maxShares: 50 }),
  });
  const fetch: FetchLike = async (input, init) =>
    app.request(input instanceof Request ? input : String(input), init);
  const client = new SlapFaceClient({ baseUrl: options.baseUrl ?? TEST_BASE_URL, fetch });
  return { app, client, upstream, fetch };
}

export const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];
export const GIF_SIGNATURE = [0x47, 0x49, 0x46, 0x38];

export function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((b, i) => bytes[i] === b);
}

export interface McpHarness {
  mcp: Client;
  api: TestApi;
  close: () => Promise<void>;
}

/** Connects a real MCP SDK client to a SlapFace MCP server over an in-memory transport. */
export async function connectMcp(
  options: { files?: FileSink; previewSize?: number } = {},
): Promise<McpHarness> {
  const api = createTestApi();
  const server = createSlapFaceMcpServer({
    client: api.client,
    files: options.files,
    previewSize: options.previewSize ?? 128,
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const mcp = new Client({ name: 'slapface-test', version: '1.0.0' });
  await Promise.all([server.connect(serverTransport), mcp.connect(clientTransport)]);
  return {
    mcp,
    api,
    close: async () => {
      await mcp.close();
      await server.close();
    },
  };
}

type ToolContent = Array<{ type: string; [key: string]: unknown }>;

/** Splits a sticker tool result into its headline, JSON body and attachments. */
export function parseToolResult(raw: unknown) {
  const result = raw as { content?: unknown; isError?: unknown };
  const content = (result.content ?? []) as ToolContent;
  const texts = content.filter((c) => c.type === 'text').map((c) => String(c.text));
  const jsonText = texts.find((t) => t.trimStart().startsWith('{'));
  return {
    isError: Boolean(result.isError),
    texts,
    headline: texts[0] ?? '',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- loose JSON for assertions
    body: (jsonText ? JSON.parse(jsonText) : {}) as Record<string, any>,
    images: content.filter((c) => c.type === 'image') as unknown as Array<{
      data: string;
      mimeType: string;
    }>,
    resources: content
      .filter((c) => c.type === 'resource')
      .map((c) => c.resource as { uri: string; mimeType?: string; text?: string; blob?: string }),
  };
}

/** Text of the first entry of a `readResource` result. */
export function resourceText(result: { contents: Array<{ text?: unknown } | object> }): string {
  const first = result.contents[0];
  return first && 'text' in first ? String(first.text) : '';
}
