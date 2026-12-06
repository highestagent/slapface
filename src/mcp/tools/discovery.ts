/** Discovery & market data: find ids, read live numbers, and get ready-made sticker links. */
import { z } from 'zod';
import { memecoinSlug, type MemecoinTarget } from '../api/index.js';
import type { ToolModule } from '../context.js';
import { json, pct, safely, text } from './results.js';
import { memecoinQueryField, nftCollectionField } from './schemas.js';

const READ_ONLY = { readOnlyHint: true, openWorldHint: true } as const;

export function summarizeMemecoin(token: MemecoinTarget) {
  const base = {
    kind: token.kind,
    name: token.name,
    ticker: `$${token.symbol.replace(/^\$+/, '').toUpperCase()}`,
    slug: memecoinSlug(token),
    imageUrl: token.imageUrl,
  };
  if (token.kind === 'coin') {
    return {
      ...base,
      priceUsd: token.currentPrice,
      change24h: token.priceChange24h,
      change7d: token.priceChange7d,
      marketCapUsd: token.marketCap,
      marketCapRank: token.marketCapRank,
      volume24hUsd: token.volume24h,
    };
  }
  return {
    ...base,
    network: token.network,
    address: token.address,
    priceUsd: token.priceUsd,
    change24h: token.priceChange24h,
    marketCapUsd: token.marketCapUsd,
    volume24hUsd: token.volume24hUsd,
  };
}

export const registerDiscoveryTools: ToolModule = (server, ctx) => {
  const { client } = ctx;
  const { links } = client;

  server.registerTool(
    'search_assets',
    {
      title: 'Search coins & NFT collections',
      description:
        'Find CoinGecko coin ids and NFT collection ids by name or symbol. Use the returned ids with the make_* sticker tools.',
      inputSchema: {
        query: z
          .string()
          .min(1)
          .max(80)
          .describe('Name or symbol, e.g. "pudgy", "bonk", "milady".'),
        limit: z.number().int().min(1).max(25).default(8),
      },
      annotations: READ_ONLY,
    },
    safely(async ({ query, limit }) => {
      const res = await client.search(query);
      return {
        content: [
          json({
            query: res.query,
            coins: res.coins.slice(0, limit).map((c) => ({
              id: c.id,
              name: c.name,
              symbol: c.symbol,
              rank: c.rank,
            })),
            nfts: res.nfts
              .slice(0, limit)
              .map((n) => ({ id: n.id, name: n.name, symbol: n.symbol })),
          }),
        ],
      };
    }),
  );

  server.registerTool(
    'get_trending',
    {
      title: 'Trending coins & NFTs',
      description:
        'What is trending on CoinGecko right now (coins and NFT collections) — good inspiration for which sticker to make.',
      inputSchema: {},
      annotations: READ_ONLY,
    },
    safely(async () => {
      const res = await client.trending();
      const pick = (items: typeof res.coins) =>
        items.map((i) => ({
          rank: i.rank,
          id: i.id,
          name: i.name,
          symbol: i.symbol,
          price: i.priceLabel,
          change24h: i.change24h,
        }));
      return {
        content: [
          json({
            coins: pick(res.coins),
            nfts: pick(res.nfts),
            categories: res.categories.map((c) => ({
              id: c.id,
              name: c.name,
              change24hUsd: c.change24hUsd,
            })),
          }),
        ],
      };
    }),
  );

  server.registerTool(
    'list_memecoins',
    {
      title: 'Memecoin leaderboard',
      description:
        "Live memecoin leaderboard from CoinGecko's meme-token category (price, 24h change, market cap). Use slugs with make_raid_sticker / make_flip_battle.",
      inputSchema: {
        order: z
          .enum(['market_cap_desc', 'volume_desc', 'market_cap_asc', 'volume_asc'])
          .default('market_cap_desc'),
        limit: z.number().int().min(1).max(50).default(15),
        page: z.number().int().min(1).max(20).default(1),
      },
      annotations: READ_ONLY,
    },
    safely(async ({ order, limit, page }) => {
      const res = await client.memecoinMarkets({ order, perPage: limit, page });
      return {
        content: [
          json({
            page,
            order,
            coins: res.coins.map((c) => ({
              rank: c.marketCapRank,
              slug: c.id,
              name: c.name,
              ticker: `$${c.symbol.toUpperCase()}`,
              priceUsd: c.currentPrice,
              change24h: c.priceChange24h,
              marketCapUsd: c.marketCap,
              volume24hUsd: c.volume24h,
            })),
          }),
        ],
      };
    }),
  );

  server.registerTool(
    'lookup_memecoin',
    {
      title: 'Look up a memecoin',
      description:
        'Resolve any ticker, name, or raw contract address (Solana or EVM, via GeckoTerminal) to live price, 24h change, market cap, the next market-cap milestone, and ready-to-use sticker URLs.',
      inputSchema: { query: memecoinQueryField },
      annotations: READ_ONLY,
    },
    safely(async ({ query }) => {
      const res = await client.resolveMemecoin(query);
      const token = summarizeMemecoin(res.token);
      return {
        content: [
          text(
            `${token.ticker} (${token.name}) ${pct(token.change24h)} 24h · next milestone ${res.milestone.targetLabel} (${res.milestone.progressPct}%)`,
          ),
          json({
            token,
            milestone: res.milestone,
            stickers: {
              raidPng: links.raid(token.slug, 'png'),
              raidGif: links.raid(token.slug, 'gif'),
              mcapPng: links.mcap(token.slug, 'png'),
              raidPackZip: links.raidPackZip(token.slug),
            },
            sharePage: links.coinPage(token.slug),
          }),
        ],
      };
    }),
  );

  server.registerTool(
    'get_nft_collection',
    {
      title: 'NFT collection stats',
      description:
        'Live floor price (native + USD), 24h/7d floor change, market cap, volume and holders for an NFT collection, plus ready-to-use sticker URLs.',
      inputSchema: { collection: nftCollectionField },
      annotations: READ_ONLY,
    },
    safely(async ({ collection }) => {
      const { nft } = await client.getNft(collection);
      return {
        content: [
          text(
            `${nft.name}: floor ${nft.floorPriceNative ?? 'n/a'} ${nft.nativeCurrencySymbol} ($${nft.floorPriceUsd ?? 'n/a'}) ${pct(nft.floorChange24hUsd)} 24h`,
          ),
          json({
            nft,
            stickers: {
              moodPng: links.autoMood(nft.id, 'png'),
              moodGif: links.autoMood(nft.id, 'gif'),
              memePackZip: links.memePackZip(nft.id),
            },
            sharePage: links.nftPage(nft.id),
          }),
        ],
      };
    }),
  );
};
