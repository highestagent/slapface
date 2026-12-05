import { useEffect, useState } from 'react';
import { Flame, Globe, Link2, Plus, Search, Trash2 } from 'lucide-react';
import {
  formatSignedPercent,
  formatSplitPrice,
  type DataSourceSpec,
  type ResolvedCoinData,
  type ResolvedSourceMap,
} from '../../shared/sticker';
import {
  fetchOnchainPools,
  fetchTopCoins,
  proxiedImage,
  searchCoinGecko,
  type OnchainPoolItem,
  type SearchResponse,
} from '../lib/api';

interface DataDrawerProps {
  sources: DataSourceSpec[];
  resolvedSources: ResolvedSourceMap;
  loading: boolean;
  error: string | null;
  onBindSource: (source: DataSourceSpec, options?: { replacePrimaryOfKind?: boolean }) => void;
  onRemoveSource: (sourceId: string) => void;
}

const FEATURED_NFTS = [
  { id: 'pudgy-penguins', name: 'Pudgy Penguins', symbol: 'PPG' },
  { id: 'bored-ape-yacht-club', name: 'Bored Ape Yacht Club', symbol: 'BAYC' },
  { id: 'cryptopunks', name: 'CryptoPunks', symbol: 'PUNK' },
  { id: 'milady-maker', name: 'Milady Maker', symbol: 'MIL' },
  { id: 'mad-lads', name: 'Mad Lads', symbol: 'MAD' },
];

export function DataDrawer({
  sources,
  resolvedSources,
  loading,
  error,
  onBindSource,
  onRemoveSource,
}: DataDrawerProps) {
  const [mode, setMode] = useState<'coins-nfts' | 'onchain'>('coins-nfts');
  const [query, setQuery] = useState('');
  const [vsCurrency, setVsCurrency] = useState('usd');
  const [topCoins, setTopCoins] = useState<ResolvedCoinData[]>([]);
  const [searchResults, setSearchResults] = useState<SearchResponse | null>(null);
  const [onchainPools, setOnchainPools] = useState<OnchainPoolItem[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    fetchTopCoins(vsCurrency, 12)
      .then(setTopCoins)
      .catch(() => setTopCoins([]));
  }, [vsCurrency]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      setOnchainPools([]);
      return;
    }

    const timer = window.setTimeout(() => {
      setSearching(true);
      const task =
        mode === 'coins-nfts'
          ? searchCoinGecko(trimmed).then(setSearchResults)
          : fetchOnchainPools(trimmed).then(setOnchainPools);
      task.catch(() => undefined).finally(() => setSearching(false));
    }, 280);

    return () => window.clearTimeout(timer);
  }, [mode, query]);

  return (
    <aside className="drawer-panel">
      <div className="drawer-header">
        <div>
          <div className="drawer-title">CoinGecko Data</div>
          <div className="drawer-subtitle">Bind 1 or multiple live assets</div>
        </div>
        <select
          className="select-input"
          style={{ width: 74, height: 28, fontSize: 11.5 }}
          value={vsCurrency}
          onChange={(e) => setVsCurrency(e.target.value)}
          aria-label="Quote currency"
        >
          <option value="usd">USD</option>
          <option value="eur">EUR</option>
          <option value="gbp">GBP</option>
          <option value="btc">BTC</option>
          <option value="eth">ETH</option>
        </select>
      </div>

      <div className="drawer-scroll">
        {error && <div className="error-banner">{error}</div>}

        {/* Bound Sources */}
        <div>
          <div className="section-label">
            <span>Bound to Sticker ({sources.length}/6)</span>
            {loading && <span>SYNCING…</span>}
          </div>
          <div className="source-chip-list">
            {sources.map((src) => {
              const resolved = resolvedSources[src.sourceId];
              let title = src.sourceId;
              let sub: string = src.kind.toUpperCase();
              let imgUrl: string | null = null;

              if (resolved?.kind === 'coin') {
                const sp = formatSplitPrice(resolved.currentPrice, resolved.vsCurrency);
                title = resolved.name;
                sub = `${sp.whole}${sp.fraction} · ${formatSignedPercent(resolved.priceChange24h)}`;
                imgUrl = proxiedImage(resolved.imageUrl);
              } else if (resolved?.kind === 'nft') {
                const sp = formatSplitPrice(
                  resolved.floorPriceNative,
                  resolved.nativeCurrencySymbol,
                  true,
                );
                title = resolved.name;
                sub = `Floor ${sp.whole}${sp.fraction}${sp.suffix}`;
                imgUrl = proxiedImage(resolved.imageUrl);
              } else if (resolved?.kind === 'global') {
                title = 'Global Crypto Market';
                sub = resolved.fearAndGreed
                  ? `F&G ${resolved.fearAndGreed.value}/100`
                  : 'Market Snapshot';
              } else if (resolved?.kind === 'trending') {
                title = `Trending ${resolved.category === 'nfts' ? 'NFTs' : 'Coins'}`;
                sub = `${resolved.items.length} live items`;
              } else if (resolved?.kind === 'onchain') {
                const sp = formatSplitPrice(resolved.priceUsd, 'usd');
                title = `${resolved.name} (${resolved.network})`;
                sub = `${sp.whole}${sp.fraction}`;
                imgUrl = proxiedImage(resolved.imageUrl);
              }

              return (
                <div className="source-card" key={src.sourceId}>
                  <div className="source-card-main">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt=""
                        className={`source-avatar ${src.kind === 'nft' ? 'square' : ''}`}
                      />
                    ) : (
                      <div className="source-avatar" />
                    )}
                    <div className="source-meta">
                      <div className="source-title">{title}</div>
                      <div className="source-sub">{sub}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="tiny-icon-btn"
                    onClick={() => onRemoveSource(src.sourceId)}
                    title="Unbind source"
                    disabled={sources.length <= 1}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Market Feeds */}
        <div>
          <div className="section-label">
            <span>Market &amp; Trending Feeds</span>
          </div>
          <div className="chip-grid">
            <button
              type="button"
              className="mini-pill-btn"
              onClick={() => onBindSource({ sourceId: 'global', kind: 'global' })}
            >
              <Globe size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />+ Global Pulse
            </button>
            <button
              type="button"
              className="mini-pill-btn"
              onClick={() =>
                onBindSource({
                  sourceId: 'trending:coins',
                  kind: 'trending',
                  category: 'coins',
                  limit: 3,
                })
              }
            >
              <Flame size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />+ Trending Coins
            </button>
            <button
              type="button"
              className="mini-pill-btn"
              onClick={() =>
                onBindSource({
                  sourceId: 'trending:nfts',
                  kind: 'trending',
                  category: 'nfts',
                  limit: 3,
                })
              }
            >
              <Flame size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />+ Trending NFTs
            </button>
          </div>
        </div>

        {/* Mode Switch & Search */}
        <div>
          <div className="segmented" style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={`seg-btn ${mode === 'coins-nfts' ? 'active' : ''}`}
              onClick={() => setMode('coins-nfts')}
            >
              Coins &amp; NFTs
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'onchain' ? 'active' : ''}`}
              onClick={() => setMode('onchain')}
            >
              Onchain DEX
            </button>
          </div>

          <div className="search-box">
            <Search size={14} />
            <input
              type="text"
              className="text-input"
              placeholder={
                mode === 'coins-nfts'
                  ? 'Search coins or NFTs (e.g. solana, pudgy)…'
                  : 'Search DEX pools (e.g. pepe, weth)…'
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Search Results or Default Catalog */}
        {mode === 'coins-nfts' && searchResults ? (
          <>
            {searchResults.coins.length > 0 && (
              <div>
                <div className="section-label">
                  <span>Coins ({searchResults.coins.length})</span>
                  {searching && <span>…</span>}
                </div>
                <div className="asset-list">
                  {searchResults.coins.slice(0, 8).map((coin) => (
                    <div className="asset-row" key={coin.id}>
                      <div className="source-card-main">
                        {coin.imageUrl && (
                          <img
                            src={proxiedImage(coin.imageUrl) ?? ''}
                            alt=""
                            className="source-avatar"
                          />
                        )}
                        <div className="source-meta">
                          <div className="source-title">{coin.name}</div>
                          <div className="source-sub">
                            {coin.symbol.toUpperCase()}
                            {coin.rank ? ` · #${coin.rank}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="asset-actions">
                        <button
                          type="button"
                          className="mini-pill-btn primary"
                          onClick={() =>
                            onBindSource(
                              {
                                sourceId: `coin:${coin.id}`,
                                kind: 'coin',
                                id: coin.id,
                                vsCurrency,
                              },
                              { replacePrimaryOfKind: true },
                            )
                          }
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          className="mini-pill-btn"
                          title="Add as extra composable source"
                          onClick={() =>
                            onBindSource({
                              sourceId: `coin:${coin.id}`,
                              kind: 'coin',
                              id: coin.id,
                              vsCurrency,
                            })
                          }
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {searchResults.nfts.length > 0 && (
              <div>
                <div className="section-label">
                  <span>NFT Collections ({searchResults.nfts.length})</span>
                </div>
                <div className="asset-list">
                  {searchResults.nfts.slice(0, 8).map((nft) => (
                    <div className="asset-row" key={nft.id}>
                      <div className="source-card-main">
                        {nft.imageUrl && (
                          <img
                            src={proxiedImage(nft.imageUrl) ?? ''}
                            alt=""
                            className="source-avatar square"
                          />
                        )}
                        <div className="source-meta">
                          <div className="source-title">{nft.name}</div>
                          <div className="source-sub">{nft.symbol.toUpperCase()} · NFT</div>
                        </div>
                      </div>
                      <div className="asset-actions">
                        <button
                          type="button"
                          className="mini-pill-btn primary"
                          onClick={() =>
                            onBindSource(
                              { sourceId: `nft:${nft.id}`, kind: 'nft', id: nft.id },
                              { replacePrimaryOfKind: true },
                            )
                          }
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          className="mini-pill-btn"
                          title="Add NFT alongside existing sources"
                          onClick={() =>
                            onBindSource({ sourceId: `nft:${nft.id}`, kind: 'nft', id: nft.id })
                          }
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : mode === 'onchain' ? (
          <div>
            <div className="section-label">
              <span>GeckoTerminal Pools</span>
              {searching && <span>SEARCHING…</span>}
            </div>
            {onchainPools.length === 0 ? (
              <div className="drawer-subtitle">
                Type a token name, ticker, or contract address to bind live DEX prices.
              </div>
            ) : (
              <div className="asset-list">
                {onchainPools.map((pool) => (
                  <div className="asset-row" key={pool.id}>
                    <div className="source-meta">
                      <div className="source-title">{pool.name}</div>
                      <div className="source-sub">
                        {pool.network.toUpperCase()} ·{' '}
                        {pool.priceUsd !== null ? `$${pool.priceUsd.toPrecision(4)}` : '—'}
                      </div>
                    </div>
                    {pool.baseTokenAddress && (
                      <button
                        type="button"
                        className="mini-pill-btn"
                        onClick={() =>
                          onBindSource({
                            sourceId: `onchain:${pool.network}:${pool.baseTokenAddress!.slice(0, 8)}`,
                            kind: 'onchain',
                            network: pool.network,
                            address: pool.baseTokenAddress!,
                          })
                        }
                      >
                        <Link2 size={11} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div>
              <div className="section-label">
                <span>Top Coins (Live)</span>
              </div>
              <div className="asset-list">
                {topCoins.map((coin) => {
                  const sp = formatSplitPrice(coin.currentPrice, coin.vsCurrency);
                  const pos = (coin.priceChange24h ?? 0) >= 0;
                  return (
                    <div className="asset-row" key={coin.id}>
                      <div className="source-card-main">
                        {coin.imageUrl && (
                          <img
                            src={proxiedImage(coin.imageUrl) ?? ''}
                            alt=""
                            className="source-avatar"
                          />
                        )}
                        <div className="source-meta">
                          <div className="source-title">{coin.name}</div>
                          <div className="source-sub">
                            {sp.whole}
                            {sp.fraction}{' '}
                            <span className={pos ? 'delta-pos' : 'delta-neg'}>
                              {formatSignedPercent(coin.priceChange24h)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="asset-actions">
                        <button
                          type="button"
                          className="mini-pill-btn primary"
                          onClick={() =>
                            onBindSource(
                              {
                                sourceId: `coin:${coin.id}`,
                                kind: 'coin',
                                id: coin.id,
                                vsCurrency,
                              },
                              { replacePrimaryOfKind: true },
                            )
                          }
                        >
                          Swap
                        </button>
                        <button
                          type="button"
                          className="mini-pill-btn"
                          title="Bind alongside current assets"
                          onClick={() =>
                            onBindSource({
                              sourceId: `coin:${coin.id}`,
                              kind: 'coin',
                              id: coin.id,
                              vsCurrency,
                            })
                          }
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="section-label">
                <span>Featured NFT Collections</span>
              </div>
              <div className="asset-list">
                {FEATURED_NFTS.map((nft) => (
                  <div className="asset-row" key={nft.id}>
                    <div className="source-meta">
                      <div className="source-title">{nft.name}</div>
                      <div className="source-sub">{nft.symbol} · NFT FLOOR</div>
                    </div>
                    <button
                      type="button"
                      className="mini-pill-btn"
                      onClick={() =>
                        onBindSource({ sourceId: `nft:${nft.id}`, kind: 'nft', id: nft.id })
                      }
                    >
                      + Bind
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
