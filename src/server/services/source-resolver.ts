import type {
  DataSourceSpec,
  ResolvedSourceData,
  ResolvedSourceMap,
} from '../../shared/sticker/index.js';
import type { CoinGeckoClient } from './coingecko.js';
import type { ImageProxyService } from './image-proxy.js';

export interface ResolveSourcesOptions {
  inlineImages?: boolean;
}

export async function resolveStickerSources(
  sources: DataSourceSpec[],
  coingecko: CoinGeckoClient,
  imageProxy: ImageProxyService,
  options: ResolveSourcesOptions = {},
): Promise<ResolvedSourceMap> {
  const result: ResolvedSourceMap = {};
  if (sources.length === 0) return result;

  // Batch coin sources by vsCurrency so multi-coin stickers only spend 1 API credit
  const coinsByCurrency = new Map<string, Array<Extract<DataSourceSpec, { kind: 'coin' }>>>();
  const otherSources: DataSourceSpec[] = [];

  for (const src of sources) {
    if (src.kind === 'coin') {
      const cur = (src.vsCurrency ?? 'usd').toLowerCase();
      const group = coinsByCurrency.get(cur) ?? [];
      group.push(src);
      coinsByCurrency.set(cur, group);
    } else {
      otherSources.push(src);
    }
  }

  const tasks: Array<Promise<void>> = [];

  for (const [vsCurrency, coinSpecs] of coinsByCurrency.entries()) {
    tasks.push(
      (async () => {
        const ids = coinSpecs.map((c) => c.id);
        const batch = await coingecko.getCoinsMarkets({
          ids,
          vsCurrency,
          perPage: Math.max(10, ids.length),
          sparkline: true,
        });
        const byId = new Map(batch.map((coin) => [coin.id.toLowerCase(), coin]));

        for (const spec of coinSpecs) {
          const found = byId.get(spec.id.toLowerCase());
          if (found) {
            result[spec.sourceId] = found;
          } else {
            const detail = await coingecko.getCoinById(spec.id, vsCurrency);
            result[spec.sourceId] = detail;
          }
        }
      })(),
    );
  }

  for (const src of otherSources) {
    tasks.push(
      (async () => {
        switch (src.kind) {
          case 'nft':
            result[src.sourceId] = await coingecko.getNftById(src.id);
            break;
          case 'trending': {
            const trending = await coingecko.getTrending();
            const items = (src.category === 'nfts' ? trending.nfts : trending.coins).slice(
              0,
              src.limit ?? 3,
            );
            result[src.sourceId] = {
              kind: 'trending',
              category: src.category,
              items,
            };
            break;
          }
          case 'global':
            result[src.sourceId] = await coingecko.getGlobal();
            break;
          case 'onchain':
            result[src.sourceId] = await coingecko.getOnchainToken(src.network, src.address);
            break;
        }
      })(),
    );
  }

  await Promise.all(tasks);

  if (options.inlineImages) {
    await inlineSourceImages(result, imageProxy);
  }

  return result;
}

async function inlineSourceImages(
  resolved: ResolvedSourceMap,
  imageProxy: ImageProxyService,
): Promise<void> {
  const inlineTasks: Array<Promise<void>> = [];

  for (const [key, entry] of Object.entries(resolved)) {
    inlineTasks.push(
      inlineSingleEntry(entry, imageProxy).then((updated) => {
        resolved[key] = updated;
      }),
    );
  }

  await Promise.all(inlineTasks);
}

async function inlineSingleEntry(
  entry: ResolvedSourceData,
  imageProxy: ImageProxyService,
): Promise<ResolvedSourceData> {
  switch (entry.kind) {
    case 'coin':
    case 'onchain': {
      const inlined = await imageProxy.toDataUri(entry.imageUrl);
      return { ...entry, imageUrl: inlined };
    }
    case 'nft': {
      const [imageUrl, bannerUrl] = await Promise.all([
        imageProxy.toDataUri(entry.imageUrl),
        imageProxy.toDataUri(entry.bannerUrl),
      ]);
      return { ...entry, imageUrl, bannerUrl };
    }
    case 'trending': {
      const items = await Promise.all(
        entry.items.map(async (item) => ({
          ...item,
          imageUrl: await imageProxy.toDataUri(item.imageUrl),
        })),
      );
      return { ...entry, items };
    }
    case 'global':
      return entry;
  }
}
