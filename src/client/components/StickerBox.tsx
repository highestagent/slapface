import { memo, useEffect, useState, type DragEvent } from 'react';
import {
  Activity,
  BarChart3,
  ChevronDown,
  Coins,
  Crown,
  DollarSign,
  Download,
  Flame,
  FolderHeart,
  Globe,
  GripHorizontal,
  Link2,
  Palette,
  Rocket,
  Search,
  Send,
  Smile,
  Sparkles,
  Swords,
  Tag,
  Target,
  Trash2,
  TrendingUp,
  Type,
  Upload,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  ANIMATION_PRESETS,
  DOODLE_CATALOG,
  HOT_MEMECOIN_MATCHUPS,
  HOT_VS_MATCHUPS,
  STAMP_TONES,
  STARTER_RECIPES,
  STICKER_PALETTES,
  formatCompactCurrency,
  formatSignedPercent,
  formatSplitPrice,
  getMemecoinDelta,
  getMemecoinMcap,
  getMemecoinTicker,
  renderDoodleInnerSvg,
  renderStickerSvg,
  type DataSourceSpec,
  type PaletteId,
  type ResolvedCoinData,
  type ResolvedNftData,
  type ResolvedTrendingItem,
  type ShellConfig,
  type StickerRecipe,
  type StickerShape,
} from '../../shared/sticker';
import {
  IMAGE_PROXY_PREFIX,
  exportPackDownload,
  fetchNftMarkets,
  fetchOnchainPools,
  proxiedImage,
  resolveMemecoin,
  searchCoinGecko,
  triggerBlobDownload,
  type MemecoinResolveResponse,
  type OnchainPoolItem,
  type SearchResponse,
} from '../lib/api';
import { compressMascotFile } from '../lib/mascotUpload';
import type { BoxTab, DragDropPayload, PackEntry } from '../state/useStudioStore';

export const DRAG_MIME = 'application/x-slapface-payload';

interface StickerBoxProps {
  activeTab: BoxTab;
  onSelectTab: (tab: BoxTab) => void;
  activeSources: DataSourceSpec[];
  topCoins: ResolvedCoinData[];
  memecoins: ResolvedCoinData[];
  loadingMemecoins: boolean;
  trendingNfts: ResolvedTrendingItem[];
  vsCurrency: string;
  onChangeCurrency: (cur: string) => void;
  shell: ShellConfig;
  onChangeShell: (patch: Partial<ShellConfig>) => void;
  onQuickAdd: (payload: DragDropPayload) => void;
  onGenerateNftPack: (nftId: string, name?: string) => void;
  generatingPack: boolean;
  onAutoMoodNft: (nftId: string) => void;
  onFloorBattle: (leftId: string, rightId: string) => void;
  onGenerateMemecoinRaidPack: (query: string) => void;
  onMemecoinAutoMood: (query: string) => void;
  onMemecoinFlip: (left: string, right: string) => void;
  onMemecoinMilestone: (query: string, targetUsd?: number) => void;
  customMascotUrl: string | null;
  useMascotInRaid: boolean;
  onChangeUseMascotInRaid: (val: boolean) => void;
  onSetCustomMascotUrl: (uri: string | null) => void;
  onSlapMascotToCanvas: (uri: string) => void;
  runningViral: boolean;
  onOpenTelegramPublish: () => void;
  onApplyRecipe: (recipe: StickerRecipe) => void;
  packName: string;
  packItems: PackEntry[];
  onChangePackName: (name: string) => void;
  onAddCurrentToPack: () => void;
  onRemovePackItem: (id: string) => void;
  onLoadPackItem: (entry: PackEntry) => void;
  onNotify: (msg: string) => void;
  sourceError: string | null;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onNeedTrending?: () => void;
}

const TAB_SHEET_TITLES: Record<BoxTab, string> = {
  nfts: 'NFT Collections & Battles',
  memes: 'Viral Meme Props & Captions',
  coins: 'Memecoins, CA Raid Kit & Coins',
  data: 'Live CoinGecko Widgets',
  style: 'Shapes, Motion & Palettes',
  sheet: 'Meme Sticker Pack',
};

const QUICK_MEMECOIN_CHIPS = ['pepe', 'wif', 'bonk', 'spx6900', 'popcat', 'brett'];

const NFT_CHAIN_FILTERS: Array<{ id: string; label: string }> = [
  { id: '', label: 'All' },
  { id: 'ethereum', label: 'ETH' },
  { id: 'solana', label: 'SOL' },
  { id: 'ordinals', label: 'BTC' },
  { id: 'base', label: 'Base' },
  { id: 'abstract', label: 'Abstract' },
  { id: 'apechain', label: 'Ape' },
];

const CHAIN_BADGE_MAP: Record<string, string> = {
  ethereum: 'ETH',
  solana: 'SOL',
  ordinals: 'BTC',
  base: 'BASE',
  abstract: 'ABS',
  apechain: 'APE',
  'polygon-pos': 'POL',
  'arbitrum-one': 'ARB',
  ronin: 'RON',
  hyperevm: 'HYPE',
  'binance-smart-chain': 'BNB',
};

function shortChainLabel(platform: string | null | undefined): string {
  if (!platform) return 'NFT';
  const key = platform.toLowerCase();
  return CHAIN_BADGE_MAP[key] ?? key.slice(0, 4).toUpperCase();
}

function formatFloorNative(val: number | null | undefined, symbol: string): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'LIVE FLOOR';
  if (val >= 100) return `${val.toFixed(0)} ${symbol}`;
  if (val >= 1) return `${val.toFixed(2)} ${symbol}`;
  if (val > 0) return `${val.toFixed(3)} ${symbol}`;
  return `0 ${symbol}`;
}

const VIRAL_MEME_CAPTIONS: Array<{ text: string; color: string }> = [
  { text: 'SWEEP IT!', color: '#FFD43B' },
  { text: 'LFG!!', color: '#FF2A55' },
  { text: "I'M FINE", color: '#38BDF8' },
  { text: 'U SOLD?!', color: '#FF5C5C' },
  { text: 'WEN FLOOR?', color: '#A855F7' },
  { text: 'GM FRENS!', color: '#22C55E' },
  { text: 'COOKED', color: '#FF8A3D' },
  { text: 'NEVER SELL', color: '#FF5C93' },
];

const QUICK_STAMPS: Array<{
  text: string;
  tone: keyof typeof STAMP_TONES;
}> = [
  { text: 'WAGMI', tone: 'emerald' },
  { text: 'NGMI', tone: 'coral' },
  { text: 'GM!', tone: 'amber' },
  { text: 'HODL', tone: 'ink' },
  { text: 'SWEPT!', tone: 'berry' },
  { text: 'FLOOR', tone: 'violet' },
  { text: 'ALPHA', tone: 'sky' },
  { text: 'RARE', tone: 'amber' },
];

const SHAPE_OPTIONS: Array<{ id: StickerShape; label: string }> = [
  { id: 'freeform', label: 'Freeform Cut' },
  { id: 'cloud-puff', label: 'Puffy Cloud' },
  { id: 'scalloped-seal', label: 'Scalloped' },
  { id: 'starburst', label: 'Starburst' },
  { id: 'heart', label: 'Heart' },
  { id: 'speech-bubble', label: 'Speech' },
  { id: 'ticket-stub', label: 'Ticket' },
  { id: 'pill', label: 'Big Pill' },
  { id: 'die-cut-card', label: 'Vinyl Card' },
  { id: 'circle-seal', label: 'Circle Seal' },
];

function startDrag(event: DragEvent, payload: DragDropPayload) {
  event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
  event.dataTransfer.effectAllowed = 'copy';
}

const THUMB_BG_PALETTE = ['#E0F2FE', '#FEF3C7', '#F3E8FF', '#FFE4EF', '#DCFCE7', '#FFE4E6'];

function NftThumb({
  imageUrl,
  label,
  seed,
  large = false,
}: {
  imageUrl: string | null | undefined;
  label: string;
  seed: string;
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const bg =
    THUMB_BG_PALETTE[
      Math.abs([...seed].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) % THUMB_BG_PALETTE.length
    ];
  const src = imageUrl && !imageUrl.includes('missing_') ? proxiedImage(imageUrl) : null;
  const cls = large ? 'peel-tile-avatar nft lg' : 'peel-tile-avatar nft';

  if (!src || failed) {
    return (
      <div
        className={cls}
        style={{
          display: 'grid',
          placeItems: 'center',
          background: bg,
          fontFamily: 'var(--font-bubbly)',
          fontWeight: 700,
          fontSize: large ? 13 : 12,
          color: '#1A1625',
        }}
      >
        {(label || 'NFT').slice(0, 4).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      width={large ? 52 : 42}
      height={large ? 52 : 42}
      decoding="async"
      className={cls}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export const StickerBox = memo(function StickerBox({
  activeTab,
  onSelectTab,
  activeSources,
  topCoins,
  memecoins,
  loadingMemecoins,
  trendingNfts,
  vsCurrency,
  onChangeCurrency,
  shell,
  onChangeShell,
  onQuickAdd,
  onGenerateNftPack,
  generatingPack,
  onAutoMoodNft,
  onFloorBattle,
  onGenerateMemecoinRaidPack,
  onMemecoinAutoMood,
  onMemecoinFlip,
  onMemecoinMilestone,
  customMascotUrl,
  useMascotInRaid,
  onChangeUseMascotInRaid,
  onSetCustomMascotUrl,
  onSlapMascotToCanvas,
  runningViral,
  onOpenTelegramPublish,
  onApplyRecipe,
  packName,
  packItems,
  onChangePackName,
  onAddCurrentToPack,
  onRemovePackItem,
  onLoadPackItem,
  onNotify,
  sourceError,
  mobileOpen = false,
  onCloseMobile,
  onNeedTrending,
}: StickerBoxProps) {
  const [nftQuery, setNftQuery] = useState('');
  const [nftSearch, setNftSearch] = useState<SearchResponse | null>(null);
  const [searchingNfts, setSearchingNfts] = useState(false);

  const [nftFeedMode, setNftFeedMode] = useState<'top-cap' | 'hot-vol' | 'trending' | 'vs'>(
    'top-cap',
  );
  const [vsLeftId, setVsLeftId] = useState('pudgy-penguins');
  const [vsRightId, setVsRightId] = useState('bored-ape-yacht-club');
  const [nftChain, setNftChain] = useState('');
  const [marketNfts, setMarketNfts] = useState<ResolvedNftData[]>([]);
  const [marketSource, setMarketSource] = useState<'markets' | 'fallback'>('markets');
  const [marketPage, setMarketPage] = useState(1);
  const [hasMoreNfts, setHasMoreNfts] = useState(false);
  const [loadingMarkets, setLoadingMarkets] = useState(false);
  const [loadingMoreNfts, setLoadingMoreNfts] = useState(false);
  const [marketsError, setMarketsError] = useState<string | null>(null);

  const [coinSubTab, setCoinSubTab] = useState<'memecoins' | 'flip' | 'mascot' | 'top'>(
    'memecoins',
  );
  const [caInput, setCaInput] = useState('');
  const [resolvingCa, setResolvingCa] = useState(false);
  const [resolvedCa, setResolvedCa] = useState<MemecoinResolveResponse | null>(null);
  const [caError, setCaError] = useState<string | null>(null);
  const [blinkNote, setBlinkNote] = useState<string | null>(null);
  const [sharingBlink, setSharingBlink] = useState(false);
  const [flipLeft, setFlipLeft] = useState('pepe');
  const [flipRight, setFlipRight] = useState('wif');
  const [mascotMeta, setMascotMeta] = useState<string | null>(null);
  const [mascotBindQuery, setMascotBindQuery] = useState('pepe');
  const [uploadingMascot, setUploadingMascot] = useState(false);

  const [coinMode, setCoinMode] = useState<'coins' | 'onchain'>('coins');
  const [coinQuery, setCoinQuery] = useState('');
  const [coinSearch, setCoinSearch] = useState<SearchResponse | null>(null);
  const [onchainPools, setOnchainPools] = useState<OnchainPoolItem[]>([]);
  const [searchingCoins, setSearchingCoins] = useState(false);

  /**
   * Checks the token trades on Solana, then copies its SlapFace /coin link. /actions.json maps
   * /coin/* to the Solana Action, so Blink-aware wallets and clients render it as a Blink.
   */
  const handleShareBlink = async (query: string) => {
    setSharingBlink(true);
    setBlinkNote(null);
    try {
      const origin = window.location.origin;
      const res = await fetch(`${origin}/api/actions/raid/${encodeURIComponent(query)}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setBlinkNote(body?.message ?? 'This token cannot be shared as a Blink.');
        return;
      }
      const blinkUrl = `${origin}/coin/${encodeURIComponent(query)}`;
      const copied = await navigator.clipboard
        .writeText(blinkUrl)
        .then(() => true)
        .catch(() => false);
      setBlinkNote(
        copied
          ? `Blink link copied: ${blinkUrl}. Blink-aware wallets show it as the live sticker with Buy buttons.`
          : `Your Blink link: ${blinkUrl}`,
      );
    } catch {
      setBlinkNote('Could not build the Blink. Try again shortly.');
    } finally {
      setSharingBlink(false);
    }
  };

  const handleResolveCa = async (queryOverride?: string) => {
    const q = (queryOverride ?? caInput).trim();
    if (!q) return;
    if (queryOverride !== undefined) setCaInput(queryOverride);
    setResolvingCa(true);
    setCaError(null);
    setBlinkNote(null);
    try {
      const res = await resolveMemecoin(q);
      setResolvedCa(res);
    } catch (err) {
      setResolvedCa(null);
      setCaError(err instanceof Error ? err.message : 'Could not find that ticker or CA');
    } finally {
      setResolvingCa(false);
    }
  };

  const handleMascotFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadingMascot(true);
    try {
      const compressed = await compressMascotFile(file);
      onSetCustomMascotUrl(compressed.dataUri);
      const kb = Math.max(1, Math.round(compressed.bytes / 1024));
      setMascotMeta(
        `${compressed.mime === 'image/png' ? 'PNG' : 'JPG'} · ${compressed.width}×${compressed.height} · ${kb} KB`,
      );
      onNotify(`Mascot ready (${kb} KB)! Tap "Slap onto Canvas" or cook a 6-Pack 🎭`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not load that image');
    } finally {
      setUploadingMascot(false);
    }
  };

  const [packFormat, setPackFormat] = useState<'webp' | 'png' | 'svg' | 'all'>('webp');
  const [packBg, setPackBg] = useState<'cobalt' | 'dark' | 'cream'>('cobalt');
  const [exportingPack, setExportingPack] = useState(false);

  const activeNftSource = activeSources.find((s) => s.kind === 'nft');
  const activeNftId = activeNftSource?.kind === 'nft' ? activeNftSource.id : 'pudgy-penguins';

  useEffect(() => {
    const trimmed = nftQuery.trim();
    if (!trimmed) {
      setNftSearch(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearchingNfts(true);
      searchCoinGecko(trimmed)
        .then(setNftSearch)
        .catch(() => undefined)
        .finally(() => setSearchingNfts(false));
    }, 260);
    return () => window.clearTimeout(timer);
  }, [nftQuery]);

  useEffect(() => {
    if (nftFeedMode === 'trending') {
      onNeedTrending?.();
      return;
    }
    if (nftFeedMode === 'vs') return;
    let cancelled = false;
    const order = nftFeedMode === 'hot-vol' ? 'h24_volume_usd_desc' : 'market_cap_usd_desc';
    setLoadingMarkets(true);
    setMarketsError(null);
    fetchNftMarkets({
      assetPlatformId: nftChain || undefined,
      order,
      perPage: 16,
      page: 1,
    })
      .then((res) => {
        if (cancelled) return;
        setMarketNfts(res.nfts);
        setMarketSource(res.source);
        setMarketPage(1);
        setHasMoreNfts(res.source === 'markets' && res.nfts.length >= 16);
      })
      .catch((err) => {
        if (cancelled) return;
        setMarketsError(err instanceof Error ? err.message : 'Failed to load NFT collections');
      })
      .finally(() => {
        if (!cancelled) setLoadingMarkets(false);
      });
    return () => {
      cancelled = true;
    };
  }, [nftFeedMode, nftChain, onNeedTrending]);

  const handleLoadMoreNfts = async () => {
    if (loadingMoreNfts || !hasMoreNfts) return;
    const nextPage = marketPage + 1;
    const order = nftFeedMode === 'hot-vol' ? 'h24_volume_usd_desc' : 'market_cap_usd_desc';
    setLoadingMoreNfts(true);
    try {
      const res = await fetchNftMarkets({
        assetPlatformId: nftChain || undefined,
        order,
        perPage: 16,
        page: nextPage,
      });
      setMarketNfts((prev) => {
        const seen = new Set(prev.map((n) => n.id));
        return [...prev, ...res.nfts.filter((n) => !seen.has(n.id))];
      });
      setMarketPage(nextPage);
      setHasMoreNfts(res.source === 'markets' && res.nfts.length >= 16);
    } catch {
      setHasMoreNfts(false);
    } finally {
      setLoadingMoreNfts(false);
    }
  };

  useEffect(() => {
    const trimmed = coinQuery.trim();
    if (!trimmed) {
      setCoinSearch(null);
      setOnchainPools([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearchingCoins(true);
      const req =
        coinMode === 'coins'
          ? searchCoinGecko(trimmed).then(setCoinSearch)
          : fetchOnchainPools(trimmed).then(setOnchainPools);
      req.catch(() => undefined).finally(() => setSearchingCoins(false));
    }, 260);
    return () => window.clearTimeout(timer);
  }, [coinMode, coinQuery]);

  const handleDownloadPack = async () => {
    if (packItems.length === 0) return;
    setExportingPack(true);
    try {
      const safeName =
        packName
          .trim()
          .replace(/[^a-zA-Z0-9 _-]/g, '')
          .slice(0, 60) || 'slapface-pack';
      const blob = await exportPackDownload({
        name: safeName,
        format: packFormat,
        size: 512,
        stickers: packItems.map((i) => i.spec),
      });
      const slug = safeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerBlobDownload(blob, `${slug}.zip`);
      onNotify(`Meme Pack ZIP downloaded (${packItems.length} stickers) ✨`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Pack export failed');
    } finally {
      setExportingPack(false);
    }
  };

  const memeProps = DOODLE_CATALOG.filter((d) => d.category === 'meme-prop');
  const cuteCharms = DOODLE_CATALOG.filter((d) => d.category === 'charm');

  return (
    <aside
      className={`sticker-box ${mobileOpen ? 'mobile-open' : ''}`}
      aria-label="Peel-off NFT meme sticker box"
    >
      <div className="mobile-sheet-head">
        <div className="mobile-sheet-handle" aria-hidden="true" />
        <div className="mobile-sheet-title-row">
          <span className="mobile-sheet-title">{TAB_SHEET_TITLES[activeTab]}</span>
          <button
            type="button"
            className="mini-pill-btn mobile-sheet-close"
            onClick={onCloseMobile}
            aria-label="Close sticker tray"
          >
            <ChevronDown size={14} aria-hidden="true" />
            <span>Done</span>
          </button>
        </div>
      </div>

      <nav className="box-tabs" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
        <button
          type="button"
          className={`box-tab ${activeTab === 'nfts' ? 'active' : ''}`}
          onClick={() => onSelectTab('nfts')}
        >
          <Crown size={15} />
          <span>NFTs</span>
        </button>
        <button
          type="button"
          className={`box-tab ${activeTab === 'memes' ? 'active' : ''}`}
          onClick={() => onSelectTab('memes')}
        >
          <Smile size={15} />
          <span>Memes</span>
        </button>
        <button
          type="button"
          className={`box-tab ${activeTab === 'coins' ? 'active' : ''}`}
          onClick={() => onSelectTab('coins')}
        >
          <Coins size={15} />
          <span>Coins</span>
        </button>
        <button
          type="button"
          className={`box-tab ${activeTab === 'data' ? 'active' : ''}`}
          onClick={() => onSelectTab('data')}
        >
          <Sparkles size={15} />
          <span>Data</span>
        </button>
        <button
          type="button"
          className={`box-tab ${activeTab === 'style' ? 'active' : ''}`}
          onClick={() => onSelectTab('style')}
        >
          <Palette size={15} />
          <span>Style</span>
        </button>
        <button
          type="button"
          className={`box-tab ${activeTab === 'sheet' ? 'active' : ''}`}
          onClick={() => onSelectTab('sheet')}
        >
          <FolderHeart size={15} />
          <span>Pack</span>
        </button>
      </nav>

      <div className="box-scroll">
        {sourceError && <div className="error-banner">{sourceError}</div>}

        {/* TAB 1: NFTS, AUTO-MOOD, VS BATTLES & 6-PACK GENERATOR */}
        {activeTab === 'nfts' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="toy-btn toy-btn-sunny toy-btn-sm"
                style={{ height: 38 }}
                disabled={runningViral}
                onClick={() => onAutoMoodNft(activeNftId)}
                title="Auto-equip reaction props based on live 24h floor move"
              >
                <Zap size={14} />
                <span>{runningViral ? 'Syncing…' : 'Vibe Sync'}</span>
              </button>
              <button
                type="button"
                className="toy-btn toy-btn-berry toy-btn-sm"
                style={{ height: 38 }}
                disabled={generatingPack}
                onClick={() => onGenerateNftPack(activeNftId)}
                title="Generate 6 viral reaction stickers for this NFT"
              >
                <Wand2 size={14} />
                <span>{generatingPack ? 'Cooking…' : '6-Pack'}</span>
              </button>
            </div>

            <div className="play-search-wrap">
              <Search size={14} />
              <input
                type="text"
                className="play-input"
                placeholder="Search any CoinGecko NFT (pudgy, milady)…"
                value={nftQuery}
                onChange={(e) => setNftQuery(e.target.value)}
              />
            </div>

            {nftSearch ? (
              <div>
                <div className="box-section-head">
                  <span>NFT Collections</span>
                  <span className="box-section-sub">
                    {searchingNfts ? '…' : nftSearch.nfts.length}
                  </span>
                </div>
                <div className="peel-grid-2">
                  {nftSearch.nfts.slice(0, 10).map((nft) => {
                    const payload: DragDropPayload = { kind: 'nft', id: nft.id, withFloor: true };
                    return (
                      <div
                        key={nft.id}
                        className="peel-tile"
                        draggable
                        onDragStart={(e) => startDrag(e, payload)}
                        onClick={() => onQuickAdd(payload)}
                      >
                        <NftThumb
                          imageUrl={nft.imageUrl}
                          label={nft.symbol || nft.name}
                          seed={nft.id}
                        />
                        <div className="peel-tile-name">{nft.name}</div>
                        <button
                          type="button"
                          className="mini-pill-btn"
                          style={{ height: 22, fontSize: 10.5 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onGenerateNftPack(nft.id, nft.name);
                          }}
                        >
                          ✨ 6-Pack
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <div className="nft-mode-bar" role="tablist" aria-label="NFT collection feed">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={nftFeedMode === 'top-cap'}
                    className={`nft-mode-pill ${nftFeedMode === 'top-cap' ? 'active' : ''}`}
                    onClick={() => setNftFeedMode('top-cap')}
                  >
                    Top Cap
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={nftFeedMode === 'hot-vol'}
                    className={`nft-mode-pill ${nftFeedMode === 'hot-vol' ? 'active' : ''}`}
                    onClick={() => setNftFeedMode('hot-vol')}
                  >
                    24h Vol
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={nftFeedMode === 'trending'}
                    className={`nft-mode-pill ${nftFeedMode === 'trending' ? 'active' : ''}`}
                    onClick={() => setNftFeedMode('trending')}
                  >
                    Hot 🔥
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={nftFeedMode === 'vs'}
                    className={`nft-mode-pill ${nftFeedMode === 'vs' ? 'active' : ''}`}
                    onClick={() => setNftFeedMode('vs')}
                  >
                    VS ⚔️
                  </button>
                </div>

                {nftFeedMode === 'vs' ? (
                  <div className="vs-arena-card">
                    <div className="box-section-head">
                      <span>Floor Battle Arena ⚔️</span>
                      <span className="box-section-sub">LIVE 24H WINNER</span>
                    </div>
                    <div className="export-item-sub" style={{ marginBottom: 10 }}>
                      Compares real CoinGecko 24h floor moves — automatically crowns today&apos;s
                      winner &amp; roasts the loser!
                    </div>

                    <div className="peel-grid-2" style={{ marginBottom: 12 }}>
                      {HOT_VS_MATCHUPS.map((m) => (
                        <button
                          key={m.label}
                          type="button"
                          className="mini-pill-btn"
                          style={{ height: 32, justifyContent: 'center' }}
                          disabled={runningViral}
                          onClick={() => {
                            setVsLeftId(m.leftId);
                            setVsRightId(m.rightId);
                            onFloorBattle(m.leftId, m.rightId);
                          }}
                        >
                          ⚔️ {m.label}
                        </button>
                      ))}
                    </div>

                    <div className="field-group" style={{ marginBottom: 8 }}>
                      <div className="field-label">
                        <span>Challenger A (Left)</span>
                      </div>
                      <select
                        className="play-select"
                        value={vsLeftId}
                        onChange={(e) => setVsLeftId(e.target.value)}
                      >
                        {[
                          { id: 'pudgy-penguins', name: 'Pudgy Penguins' },
                          { id: 'bored-ape-yacht-club', name: 'Bored Ape Yacht Club' },
                          { id: 'cryptopunks', name: 'CryptoPunks' },
                          { id: 'milady-maker', name: 'Milady Maker' },
                          { id: 'mad-lads', name: 'Mad Lads' },
                          { id: 'azuki', name: 'Azuki' },
                          ...marketNfts
                            .filter(
                              (n) =>
                                ![
                                  'pudgy-penguins',
                                  'bored-ape-yacht-club',
                                  'cryptopunks',
                                  'milady-maker',
                                  'mad-lads',
                                  'azuki',
                                ].includes(n.id),
                            )
                            .map((n) => ({ id: n.id, name: n.name })),
                        ].map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field-group" style={{ marginBottom: 12 }}>
                      <div className="field-label">
                        <span>Challenger B (Right)</span>
                      </div>
                      <select
                        className="play-select"
                        value={vsRightId}
                        onChange={(e) => setVsRightId(e.target.value)}
                      >
                        {[
                          { id: 'bored-ape-yacht-club', name: 'Bored Ape Yacht Club' },
                          { id: 'pudgy-penguins', name: 'Pudgy Penguins' },
                          { id: 'cryptopunks', name: 'CryptoPunks' },
                          { id: 'milady-maker', name: 'Milady Maker' },
                          { id: 'mad-lads', name: 'Mad Lads' },
                          { id: 'azuki', name: 'Azuki' },
                          ...marketNfts
                            .filter(
                              (n) =>
                                ![
                                  'pudgy-penguins',
                                  'bored-ape-yacht-club',
                                  'cryptopunks',
                                  'milady-maker',
                                  'mad-lads',
                                  'azuki',
                                ].includes(n.id),
                            )
                            .map((n) => ({ id: n.id, name: n.name })),
                        ].map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      className="toy-btn toy-btn-berry"
                      style={{ width: '100%' }}
                      disabled={runningViral || vsLeftId === vsRightId}
                      onClick={() => onFloorBattle(vsLeftId, vsRightId)}
                    >
                      <Swords size={16} />
                      <span>{runningViral ? 'Cooking Battle…' : 'Launch Floor Battle!'}</span>
                    </button>
                  </div>
                ) : nftFeedMode !== 'trending' ? (
                  <>
                    <div className="nft-chain-row" aria-label="Filter NFTs by blockchain">
                      {NFT_CHAIN_FILTERS.map((chain) => (
                        <button
                          key={chain.id || 'all'}
                          type="button"
                          className={`nft-chain-chip ${nftChain === chain.id ? 'active' : ''}`}
                          onClick={() => setNftChain(chain.id)}
                        >
                          {chain.label}
                        </button>
                      ))}
                    </div>

                    {marketsError && <div className="error-banner">{marketsError}</div>}

                    <div>
                      <div className="box-section-head">
                        <span>
                          {nftFeedMode === 'hot-vol'
                            ? 'Hot 24h NFT Collections'
                            : 'Top NFT Collections'}
                        </span>
                        <span className="box-section-sub">
                          {loadingMarkets
                            ? 'LOADING…'
                            : marketSource === 'markets'
                              ? `${marketNfts.length} LIVE`
                              : 'CURATED LIVE'}
                        </span>
                      </div>

                      {loadingMarkets ? (
                        <div className="peel-grid-2">
                          {Array.from({ length: 6 }).map((_, idx) => (
                            <div key={idx} className="peel-tile peel-tile-skeleton">
                              <div className="skeleton-avatar" />
                              <div className="skeleton-line" />
                              <div className="skeleton-line short" />
                            </div>
                          ))}
                        </div>
                      ) : marketNfts.length === 0 ? (
                        <div className="drag-hint-banner">
                          <span>No collections found on this chain — try All or search above!</span>
                        </div>
                      ) : (
                        <>
                          <div className="peel-grid-2">
                            {marketNfts.map((nft) => {
                              const payload: DragDropPayload = {
                                kind: 'nft',
                                id: nft.id,
                                withFloor: true,
                              };
                              const pos = (nft.floorChange24hUsd ?? 0) >= 0;
                              return (
                                <div
                                  key={nft.id}
                                  className="peel-tile"
                                  draggable
                                  onDragStart={(e) => startDrag(e, payload)}
                                  onClick={() => onQuickAdd(payload)}
                                >
                                  <span className="nft-chain-badge">
                                    {shortChainLabel(nft.platform)}
                                  </span>
                                  <NftThumb
                                    imageUrl={nft.imageUrl}
                                    label={nft.symbol || nft.name}
                                    seed={nft.id}
                                    large
                                  />
                                  <div className="peel-tile-name">{nft.name}</div>
                                  <div className="peel-tile-meta">
                                    {formatFloorNative(
                                      nft.floorPriceNative,
                                      nft.nativeCurrencySymbol,
                                    )}{' '}
                                    {nft.floorChange24hUsd !== null && (
                                      <span className={pos ? 'delta-pos' : 'delta-neg'}>
                                        {formatSignedPercent(nft.floorChange24hUsd)}
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    className="mini-pill-btn"
                                    style={{ height: 22, fontSize: 10.5 }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onGenerateNftPack(nft.id, nft.name);
                                    }}
                                  >
                                    ✨ 6-Pack
                                  </button>
                                </div>
                              );
                            })}
                          </div>

                          {hasMoreNfts && (
                            <button
                              type="button"
                              className="toy-btn toy-btn-sm"
                              style={{ width: '100%', marginTop: 10 }}
                              disabled={loadingMoreNfts}
                              onClick={() => void handleLoadMoreNfts()}
                            >
                              {loadingMoreNfts ? 'Loading more…' : 'Load More Collections'}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div>
                    <div className="box-section-head">
                      <span>Trending NFTs Live 🔥</span>
                      <span className="box-section-sub">DRAG OR 6-PACK</span>
                    </div>
                    <div className="peel-grid-2">
                      {trendingNfts.map((nft) => {
                        const payload: DragDropPayload = {
                          kind: 'nft',
                          id: nft.id,
                          withFloor: true,
                        };
                        const pos = (nft.change24h ?? 0) >= 0;
                        return (
                          <div
                            key={nft.id}
                            className="peel-tile"
                            draggable
                            onDragStart={(e) => startDrag(e, payload)}
                            onClick={() => onQuickAdd(payload)}
                          >
                            <NftThumb
                              imageUrl={nft.imageUrl}
                              label={nft.symbol || nft.name}
                              seed={nft.id}
                              large
                            />
                            <div className="peel-tile-name">{nft.name}</div>
                            <div className="peel-tile-meta">
                              {nft.priceLabel}{' '}
                              <span className={pos ? 'delta-pos' : 'delta-neg'}>
                                {formatSignedPercent(nft.change24h)}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="mini-pill-btn"
                              style={{ height: 22, fontSize: 10.5 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onGenerateNftPack(nft.id, nft.name);
                              }}
                            >
                              ✨ 6-Pack
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* TAB 2: VIRAL MEME PROPS, CAPTIONS & KAWAII CHARMS */}
        {activeTab === 'memes' && (
          <>
            <div className="drag-hint-banner">
              <GripHorizontal size={16} />
              <span>Drop Laser Eyes, Shades, or Tears right on an NFT&apos;s face!</span>
            </div>

            <div>
              <div className="box-section-head">
                <span>Drag-On Meme Face Props</span>
                <span className="box-section-sub">REACTION GEAR</span>
              </div>
              <div className="peel-grid-3">
                {memeProps.map((item) => {
                  const payload: DragDropPayload = { kind: 'doodle', doodle: item.kind };
                  return (
                    <div
                      key={item.kind}
                      className="peel-tile"
                      draggable
                      onDragStart={(e) => startDrag(e, payload)}
                      onClick={() => onQuickAdd(payload)}
                    >
                      <svg
                        className="peel-doodle-svg"
                        viewBox="-52 -52 104 104"
                        dangerouslySetInnerHTML={{ __html: renderDoodleInnerSvg(item.kind) }}
                      />
                      <div className="peel-tile-name" style={{ fontSize: 11 }}>
                        {item.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="box-section-head">
                <span>Viral Meme Captions</span>
                <span className="box-section-sub">DOUBLE-CLICK EDIT</span>
              </div>
              <div className="stamp-tray-grid">
                {VIRAL_MEME_CAPTIONS.map((cap) => {
                  const payload: DragDropPayload = {
                    kind: 'caption',
                    text: cap.text,
                    color: cap.color,
                  };
                  return (
                    <div
                      key={cap.text}
                      className="stamp-chip-drag"
                      style={{ background: '#FFFDF8', color: '#23202A' }}
                      draggable
                      onDragStart={(e) => startDrag(e, payload)}
                      onClick={() => onQuickAdd(payload)}
                    >
                      <span style={{ color: cap.color, marginRight: 4 }}>●</span>
                      {cap.text}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="box-section-head">
                <span>Pop Stamps</span>
              </div>
              <div className="stamp-tray-grid">
                {QUICK_STAMPS.map((st) => {
                  const tone = STAMP_TONES[st.tone];
                  const payload: DragDropPayload = {
                    kind: 'stamp',
                    text: st.text,
                    tone: st.tone,
                  };
                  return (
                    <div
                      key={st.text}
                      className="stamp-chip-drag"
                      style={{ background: tone.bg, color: tone.fg }}
                      draggable
                      onDragStart={(e) => startDrag(e, payload)}
                      onClick={() => onQuickAdd(payload)}
                    >
                      {st.text}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="box-section-head">
                <span>Cute Sticker Charms</span>
                <span className="box-section-sub">PACK EXTRAS</span>
              </div>
              <div className="peel-grid-3">
                {cuteCharms.map((item) => {
                  const payload: DragDropPayload = { kind: 'doodle', doodle: item.kind };
                  return (
                    <div
                      key={item.kind}
                      className="peel-tile"
                      draggable
                      onDragStart={(e) => startDrag(e, payload)}
                      onClick={() => onQuickAdd(payload)}
                    >
                      <svg
                        className="peel-doodle-svg"
                        viewBox="-52 -52 104 104"
                        dangerouslySetInnerHTML={{ __html: renderDoodleInnerSvg(item.kind) }}
                      />
                      <div className="peel-tile-name" style={{ fontSize: 11 }}>
                        {item.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* TAB 3: MEMECOINS RAID KIT, FLIPPENING VS, CUSTOM MASCOT & TOP COINS */}
        {activeTab === 'coins' && (
          <>
            <div className="nft-mode-bar" role="tablist" aria-label="Memecoin and Coin modes">
              <button
                type="button"
                role="tab"
                aria-selected={coinSubTab === 'memecoins'}
                className={`nft-mode-pill ${coinSubTab === 'memecoins' ? 'active' : ''}`}
                onClick={() => setCoinSubTab('memecoins')}
              >
                🔥 Memes
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={coinSubTab === 'flip'}
                className={`nft-mode-pill ${coinSubTab === 'flip' ? 'active' : ''}`}
                onClick={() => setCoinSubTab('flip')}
              >
                ⚔️ Flip VS
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={coinSubTab === 'mascot'}
                className={`nft-mode-pill ${coinSubTab === 'mascot' ? 'active' : ''}`}
                onClick={() => setCoinSubTab('mascot')}
              >
                🎭 Mascot
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={coinSubTab === 'top'}
                className={`nft-mode-pill ${coinSubTab === 'top' ? 'active' : ''}`}
                onClick={() => setCoinSubTab('top')}
              >
                Top Coins
              </button>
            </div>

            {coinSubTab === 'memecoins' && (
              <>
                <div className="ca-raid-hero">
                  <div className="ca-raid-hero-head">
                    <Rocket size={15} aria-hidden="true" />
                    <span>Paste Any Contract Address or $Ticker</span>
                  </div>
                  <div className="ca-raid-input-row">
                    <input
                      type="text"
                      className="play-input"
                      placeholder="Solana / Base / ETH CA or $PEPE…"
                      value={caInput}
                      onChange={(e) => setCaInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleResolveCa();
                      }}
                    />
                    <button
                      type="button"
                      className="toy-btn toy-btn-sunny toy-btn-sm"
                      style={{ flexShrink: 0, height: 36 }}
                      disabled={resolvingCa || !caInput.trim()}
                      onClick={() => void handleResolveCa()}
                    >
                      {resolvingCa ? '…' : 'Lookup'}
                    </button>
                  </div>

                  <div className="ca-quick-chips">
                    {QUICK_MEMECOIN_CHIPS.map((slug) => (
                      <button
                        key={slug}
                        type="button"
                        className="mini-pill-btn"
                        style={{ height: 22, fontSize: 10.5 }}
                        onClick={() => void handleResolveCa(slug)}
                      >
                        ${slug.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  {caError && <div className="error-banner">{caError}</div>}

                  {resolvedCa && (
                    <div className="ca-resolved-card">
                      <div className="ca-resolved-top">
                        <NftThumb
                          imageUrl={
                            useMascotInRaid && customMascotUrl
                              ? customMascotUrl
                              : resolvedCa.token.imageUrl
                          }
                          label={resolvedCa.token.symbol}
                          seed={resolvedCa.sourceSpec.sourceId}
                        />
                        <div className="ca-resolved-info">
                          <div className="ca-resolved-title">
                            <span>{getMemecoinTicker(resolvedCa.token)}</span>
                            <span className="ca-chain-pill">
                              {resolvedCa.token.kind === 'onchain'
                                ? resolvedCa.token.network.toUpperCase()
                                : 'COINGECKO'}
                            </span>
                          </div>
                          <div className="ca-resolved-meta">
                            <span>
                              MCAP {formatCompactCurrency(getMemecoinMcap(resolvedCa.token))}
                            </span>
                            <span
                              className={
                                (getMemecoinDelta(resolvedCa.token) ?? 0) >= 0
                                  ? 'delta-pos'
                                  : 'delta-neg'
                              }
                            >
                              {formatSignedPercent(getMemecoinDelta(resolvedCa.token))}
                            </span>
                            <span>
                              🎯 {resolvedCa.milestone.progressPct}% →{' '}
                              {resolvedCa.milestone.targetLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="ca-action-grid">
                        <button
                          type="button"
                          className="toy-btn toy-btn-berry toy-btn-sm"
                          disabled={generatingPack}
                          onClick={() => {
                            const q =
                              resolvedCa.token.kind === 'coin'
                                ? resolvedCa.token.id
                                : `${resolvedCa.token.network}:${resolvedCa.token.address}`;
                            onGenerateMemecoinRaidPack(q);
                          }}
                        >
                          <Rocket size={13} aria-hidden="true" />
                          <span>{generatingPack ? 'Cooking…' : 'Raid 6-Pack'}</span>
                        </button>
                        <button
                          type="button"
                          className="toy-btn toy-btn-sunny toy-btn-sm"
                          disabled={runningViral}
                          onClick={() => {
                            const q =
                              resolvedCa.token.kind === 'coin'
                                ? resolvedCa.token.id
                                : `${resolvedCa.token.network}:${resolvedCa.token.address}`;
                            onMemecoinMilestone(q);
                          }}
                        >
                          <Target size={13} aria-hidden="true" />
                          <span>MCAP GIF</span>
                        </button>
                        <button
                          type="button"
                          className="toy-btn toy-btn-sm"
                          disabled={runningViral}
                          onClick={() => {
                            const q =
                              resolvedCa.token.kind === 'coin'
                                ? resolvedCa.token.id
                                : `${resolvedCa.token.network}:${resolvedCa.token.address}`;
                            onMemecoinAutoMood(q);
                          }}
                        >
                          <Zap size={13} aria-hidden="true" />
                          <span>Auto-Mood</span>
                        </button>
                        <button
                          type="button"
                          className="toy-btn toy-btn-sm"
                          onClick={() => {
                            const mascot =
                              useMascotInRaid && customMascotUrl ? customMascotUrl : undefined;
                            if (resolvedCa.token.kind === 'coin') {
                              onQuickAdd({
                                kind: 'coin',
                                id: resolvedCa.token.id,
                                vsCurrency: 'usd',
                                withPrice: true,
                                customImageUrl: mascot,
                              });
                            } else {
                              onQuickAdd({
                                kind: 'onchain',
                                network: resolvedCa.token.network,
                                address: resolvedCa.token.address,
                                withPrice: true,
                                customImageUrl: mascot,
                              });
                            }
                          }}
                        >
                          <span>+ Drop</span>
                        </button>
                        <button
                          type="button"
                          className="toy-btn toy-btn-berry toy-btn-sm ca-blink-btn"
                          disabled={sharingBlink}
                          title="Share a Solana Blink: the live sticker with Buy buttons, routed through Jupiter"
                          onClick={() => {
                            const q =
                              resolvedCa.token.kind === 'coin'
                                ? resolvedCa.token.id
                                : `${resolvedCa.token.network}:${resolvedCa.token.address}`;
                            void handleShareBlink(q);
                          }}
                        >
                          <Link2 size={13} aria-hidden="true" />
                          <span>{sharingBlink ? 'Building Blink…' : 'Share as Solana Blink'}</span>
                        </button>
                      </div>
                      {blinkNote && <div className="ca-blink-note">{blinkNote}</div>}
                    </div>
                  )}
                </div>

                <div>
                  <div className="box-section-head">
                    <span>Trending Memecoins</span>
                    <span className="box-section-sub">
                      {loadingMemecoins ? 'LOADING…' : `${memecoins.length} LIVE`}
                    </span>
                  </div>
                  <div className="peel-grid-2">
                    {memecoins.slice(0, 16).map((coin) => {
                      const pos = (coin.priceChange24h ?? 0) >= 0;
                      const payload: DragDropPayload = {
                        kind: 'coin',
                        id: coin.id,
                        vsCurrency: 'usd',
                        withPrice: true,
                        customImageUrl:
                          useMascotInRaid && customMascotUrl ? customMascotUrl : undefined,
                      };
                      return (
                        <div
                          key={coin.id}
                          className="peel-tile memecoin-tile"
                          draggable
                          onDragStart={(e) => startDrag(e, payload)}
                          onClick={() => onQuickAdd(payload)}
                        >
                          <NftThumb imageUrl={coin.imageUrl} label={coin.symbol} seed={coin.id} />
                          <div className="peel-tile-name">${coin.symbol.toUpperCase()}</div>
                          <div className="peel-tile-meta">
                            {formatCompactCurrency(coin.marketCap)}{' '}
                            <span className={pos ? 'delta-pos' : 'delta-neg'}>
                              {formatSignedPercent(coin.priceChange24h)}
                            </span>
                          </div>
                          <div className="memecoin-tile-actions">
                            <button
                              type="button"
                              className="mini-pill-btn"
                              style={{ height: 22, fontSize: 10, padding: '0 6px' }}
                              disabled={generatingPack}
                              onClick={(e) => {
                                e.stopPropagation();
                                onGenerateMemecoinRaidPack(coin.id);
                              }}
                              title={`Cook 6-Sticker Raid Pack for $${coin.symbol.toUpperCase()}`}
                            >
                              🚀 6-Pack
                            </button>
                            <button
                              type="button"
                              className="mini-pill-btn"
                              style={{ height: 22, fontSize: 10, padding: '0 6px' }}
                              disabled={runningViral}
                              onClick={(e) => {
                                e.stopPropagation();
                                onMemecoinMilestone(coin.id);
                              }}
                              title={`Cook MCAP Goal sticker for $${coin.symbol.toUpperCase()}`}
                            >
                              🎯 MCAP
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {coinSubTab === 'flip' && (
              <div className="vs-arena-card">
                <div className="vs-arena-title">
                  <Swords size={15} aria-hidden="true" />
                  <span>Memecoin Flippening Arena</span>
                </div>
                <div className="export-item-sub" style={{ marginBottom: 8 }}>
                  Pit any two memecoins or DEX contract addresses head-to-head on 24h pump &amp;
                  Market Cap flippening multiple.
                </div>
                <div className="vs-matchup-list">
                  {HOT_MEMECOIN_MATCHUPS.map((m) => (
                    <button
                      key={`${m.leftQuery}-${m.rightQuery}`}
                      type="button"
                      className="vs-matchup-btn"
                      disabled={runningViral}
                      onClick={() => {
                        setFlipLeft(m.leftQuery);
                        setFlipRight(m.rightQuery);
                        onMemecoinFlip(m.leftQuery, m.rightQuery);
                      }}
                    >
                      <span>{m.label}</span>
                      <span className="vs-badge">FLIP!</span>
                    </button>
                  ))}
                </div>
                <div className="vs-custom-row">
                  <input
                    type="text"
                    className="play-input"
                    placeholder="Coin A or CA (pepe)"
                    value={flipLeft}
                    onChange={(e) => setFlipLeft(e.target.value)}
                  />
                  <span className="vs-mid">VS</span>
                  <input
                    type="text"
                    className="play-input"
                    placeholder="Coin B or CA (wif)"
                    value={flipRight}
                    onChange={(e) => setFlipRight(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="toy-btn toy-btn-berry toy-btn-sm"
                  style={{ width: '100%', marginTop: 8 }}
                  disabled={runningViral || !flipLeft.trim() || !flipRight.trim()}
                  onClick={() => onMemecoinFlip(flipLeft.trim(), flipRight.trim())}
                >
                  <Swords size={14} aria-hidden="true" />
                  <span>{runningViral ? 'Cooking Flippening…' : 'Start Flippening Battle!'}</span>
                </button>
              </div>
            )}

            {coinSubTab === 'mascot' && (
              <div className="mascot-card">
                <div className="ca-raid-hero-head">
                  <Upload size={15} aria-hidden="true" />
                  <span>Slap Your Community Mascot</span>
                </div>
                <div className="export-item-sub">
                  Upload any transparent PNG or JPG mascot, pair it with live CoinGecko or DEX
                  contract data, and auto-generate a full 6-Sticker Telegram Raid Pack!
                </div>

                {customMascotUrl ? (
                  <div className="mascot-preview-wrap">
                    <img
                      src={customMascotUrl}
                      alt="Uploaded custom mascot"
                      className="mascot-preview-img"
                    />
                    <div className="mascot-preview-meta">
                      <strong>Mascot Loaded ✨</strong>
                      <span>{mascotMeta ?? 'Compressed PNG/JPG'}</span>
                      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                        <button
                          type="button"
                          className="toy-btn toy-btn-sunny toy-btn-sm"
                          onClick={() => onSlapMascotToCanvas(customMascotUrl)}
                        >
                          Slap on Canvas
                        </button>
                        <button
                          type="button"
                          className="toy-btn toy-btn-sm"
                          onClick={() => {
                            onSetCustomMascotUrl(null);
                            setMascotMeta(null);
                          }}
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <label className="mascot-dropzone">
                    <Upload size={22} aria-hidden="true" />
                    <strong>
                      {uploadingMascot ? 'Compressing Mascot…' : 'Drop or Pick Mascot PNG / JPG'}
                    </strong>
                    <span>Auto-sized under 48 KB for crisp PNG, GIF &amp; TG WebP packs</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handleMascotFileChange(file);
                      }}
                    />
                  </label>
                )}

                {customMascotUrl && (
                  <>
                    <label className="toggle-row" style={{ marginTop: 4 }}>
                      <span>Use my mascot in Raid 6-Packs &amp; Stickers</span>
                      <input
                        type="checkbox"
                        checked={useMascotInRaid}
                        onChange={(e) => onChangeUseMascotInRaid(e.target.checked)}
                      />
                    </label>

                    <label
                      className="toy-btn toy-btn-sm"
                      style={{ width: '100%', cursor: 'pointer', justifyContent: 'center' }}
                    >
                      <Upload size={13} aria-hidden="true" />
                      <span>Swap Mascot Image</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          void handleMascotFileChange(file);
                        }}
                      />
                    </label>
                  </>
                )}

                <div className="mascot-bind-box">
                  <div className="box-section-head" style={{ marginBottom: 6 }}>
                    <span>Bind to Live Ticker or CA</span>
                    <span className="box-section-sub">6-STICKER RAID PACK</span>
                  </div>
                  <input
                    type="text"
                    className="play-input"
                    placeholder="Ticker (pepe, wif) or Solana/Base CA…"
                    value={mascotBindQuery}
                    onChange={(e) => setMascotBindQuery(e.target.value)}
                  />
                  <button
                    type="button"
                    className="toy-btn toy-btn-berry toy-btn-sm"
                    style={{ width: '100%', marginTop: 8 }}
                    disabled={generatingPack || !mascotBindQuery.trim()}
                    onClick={() => onGenerateMemecoinRaidPack(mascotBindQuery.trim())}
                  >
                    <Rocket size={14} aria-hidden="true" />
                    <span>
                      {generatingPack
                        ? 'Cooking 6-Pack…'
                        : customMascotUrl
                          ? 'Cook Mascot Raid 6-Pack!'
                          : 'Cook Raid 6-Pack!'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {coinSubTab === 'top' && (
              <>
                <div style={{ display: 'flex', gap: 6 }}>
                  <div className="play-search-wrap" style={{ flex: 1 }}>
                    <Search size={14} />
                    <input
                      type="text"
                      className="play-input"
                      placeholder={coinMode === 'coins' ? 'Find coin (btc, sol)…' : 'DEX pool…'}
                      value={coinQuery}
                      onChange={(e) => setCoinQuery(e.target.value)}
                    />
                  </div>
                  <select
                    className="play-select"
                    style={{ width: 72, padding: '0 8px' }}
                    value={vsCurrency}
                    onChange={(e) => onChangeCurrency(e.target.value)}
                    aria-label="Quote currency"
                  >
                    <option value="usd">USD</option>
                    <option value="eur">EUR</option>
                    <option value="gbp">GBP</option>
                    <option value="btc">BTC</option>
                    <option value="eth">ETH</option>
                  </select>
                </div>

                <div className="segmented">
                  <button
                    type="button"
                    className={`seg-btn ${coinMode === 'coins' ? 'active' : ''}`}
                    onClick={() => setCoinMode('coins')}
                  >
                    Live Coins
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${coinMode === 'onchain' ? 'active' : ''}`}
                    onClick={() => setCoinMode('onchain')}
                  >
                    Onchain DEX
                  </button>
                </div>

                {coinMode === 'onchain' ? (
                  <div>
                    <div className="box-section-head">
                      <span>GeckoTerminal Pools</span>
                      <span className="box-section-sub">
                        {searchingCoins ? '…' : onchainPools.length}
                      </span>
                    </div>
                    {onchainPools.length === 0 ? (
                      <div className="export-item-sub">
                        Search any memecoin ticker or contract address to drag live DEX prices onto
                        your sticker.
                      </div>
                    ) : (
                      <div className="peel-grid-2">
                        {onchainPools.slice(0, 8).map((pool) => {
                          if (!pool.baseTokenAddress) return null;
                          const payload: DragDropPayload = {
                            kind: 'onchain',
                            network: pool.network,
                            address: pool.baseTokenAddress,
                            withPrice: true,
                          };
                          return (
                            <div
                              key={pool.id}
                              className="peel-tile"
                              draggable
                              onDragStart={(e) => startDrag(e, payload)}
                              onClick={() => onQuickAdd(payload)}
                            >
                              <div className="peel-tile-name">{pool.name}</div>
                              <div className="peel-tile-meta">
                                {pool.network.toUpperCase()} ·{' '}
                                {pool.priceUsd !== null ? `$${pool.priceUsd.toPrecision(3)}` : '—'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : coinSearch ? (
                  <div className="peel-grid-2">
                    {coinSearch.coins.slice(0, 10).map((coin) => {
                      const payload: DragDropPayload = {
                        kind: 'coin',
                        id: coin.id,
                        vsCurrency,
                        withPrice: true,
                      };
                      return (
                        <div
                          key={coin.id}
                          className="peel-tile"
                          draggable
                          onDragStart={(e) => startDrag(e, payload)}
                          onClick={() => onQuickAdd(payload)}
                        >
                          {coin.imageUrl && (
                            <img
                              src={proxiedImage(coin.imageUrl) ?? ''}
                              alt=""
                              width={42}
                              height={42}
                              loading="lazy"
                              decoding="async"
                              className="peel-tile-avatar"
                            />
                          )}
                          <div className="peel-tile-name">{coin.name}</div>
                          <div className="peel-tile-meta">{coin.symbol.toUpperCase()} · +Price</div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="peel-grid-2">
                    {topCoins.slice(0, 10).map((coin) => {
                      const sp = formatSplitPrice(coin.currentPrice, coin.vsCurrency);
                      const pos = (coin.priceChange24h ?? 0) >= 0;
                      const payload: DragDropPayload = {
                        kind: 'coin',
                        id: coin.id,
                        vsCurrency,
                      };
                      return (
                        <div
                          key={coin.id}
                          className="peel-tile"
                          draggable
                          onDragStart={(e) => startDrag(e, payload)}
                          onClick={() => onQuickAdd(payload)}
                        >
                          {coin.imageUrl && (
                            <img
                              src={proxiedImage(coin.imageUrl) ?? ''}
                              alt=""
                              width={42}
                              height={42}
                              loading="lazy"
                              decoding="async"
                              className="peel-tile-avatar"
                            />
                          )}
                          <div className="peel-tile-name">{coin.name}</div>
                          <div className="peel-tile-meta">
                            {sp.whole}
                            {sp.fraction}{' '}
                            <span className={pos ? 'delta-pos' : 'delta-neg'}>
                              {formatSignedPercent(coin.priceChange24h)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* TAB 4: LIVE DATA WIDGET STICKERS */}
        {activeTab === 'data' && (
          <>
            <div className="drag-hint-banner">
              <Activity size={15} />
              <span>Drag live CoinGecko price, floor &amp; sentiment stickers!</span>
            </div>

            <div className="peel-grid-2">
              {[
                {
                  label: 'Price / Floor',
                  meta: 'Live spot or ETH floor',
                  icon: DollarSign,
                  bg: '#FFF5CC',
                  payload: { kind: 'layer', layerType: 'price' } as DragDropPayload,
                },
                {
                  label: 'Mood % Pill',
                  meta: '24h / 7d pump or dump',
                  icon: TrendingUp,
                  bg: '#DCFCE7',
                  payload: { kind: 'layer', layerType: 'delta' } as DragDropPayload,
                },
                {
                  label: '7d Squiggle',
                  meta: 'Sparkline wave',
                  icon: Activity,
                  bg: '#E0F2FE',
                  payload: { kind: 'layer', layerType: 'sparkline' } as DragDropPayload,
                },
                {
                  label: 'Bubbly Text',
                  meta: 'Double-click edit',
                  icon: Type,
                  bg: '#FFE4EF',
                  payload: { kind: 'layer', layerType: 'caption' } as DragDropPayload,
                },
                {
                  label: 'Name & Rank',
                  meta: 'Ticker + #rank',
                  icon: Tag,
                  bg: '#F3E8FF',
                  payload: { kind: 'layer', layerType: 'identity' } as DragDropPayload,
                },
                {
                  label: 'MCAP Goal',
                  meta: 'Progress to $1M / $1B',
                  icon: Target,
                  bg: '#FEF3C7',
                  payload: { kind: 'layer', layerType: 'mcap-milestone' } as DragDropPayload,
                },
                {
                  label: 'Stats Bubbles',
                  meta: 'Vol / Holders / Cap',
                  icon: BarChart3,
                  bg: '#FFF4E4',
                  payload: { kind: 'layer', layerType: 'stats' } as DragDropPayload,
                },
                {
                  label: 'Trending NFTs',
                  meta: 'Top 3 hot collections',
                  icon: Flame,
                  bg: '#FFE4E6',
                  payload: {
                    kind: 'layer',
                    layerType: 'trending-strip',
                    sourceSpec: {
                      sourceId: 'trending:nfts',
                      kind: 'trending',
                      category: 'nfts',
                      limit: 3,
                    },
                  } as DragDropPayload,
                },
                {
                  label: 'Fear & Greed',
                  meta: 'Global mood gauge',
                  icon: Globe,
                  bg: '#DCFCE7',
                  payload: {
                    kind: 'layer',
                    layerType: 'stats',
                    sourceSpec: { sourceId: 'global', kind: 'global' },
                  } as DragDropPayload,
                },
              ].map((widget) => {
                const Icon = widget.icon;
                return (
                  <div
                    key={widget.label}
                    className="peel-tile"
                    style={{ background: widget.bg }}
                    draggable
                    onDragStart={(e) => startDrag(e, widget.payload)}
                    onClick={() => onQuickAdd(widget.payload)}
                  >
                    <Icon size={22} strokeWidth={2.4} />
                    <div className="peel-tile-name">{widget.label}</div>
                    <div className="peel-tile-meta">{widget.meta}</div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* TAB 5: SHAPES, PALETTES & MEME TEMPLATES */}
        {activeTab === 'style' && (
          <>
            <div>
              <div className="box-section-head">
                <span>Animated Motion (GIF / Live)</span>
              </div>
              <div className="chip-grid">
                {ANIMATION_PRESETS.map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    className={`metric-chip ${(shell.animation ?? 'none') === anim.id ? 'active' : ''}`}
                    onClick={() => onChangeShell({ animation: anim.id })}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="box-section-head">
                <span>Die-Cut Shape</span>
              </div>
              <div className="chip-grid">
                {SHAPE_OPTIONS.map((sh) => (
                  <button
                    key={sh.id}
                    type="button"
                    className={`metric-chip ${shell.shape === sh.id ? 'active' : ''}`}
                    onClick={() => onChangeShell({ shape: sh.id })}
                  >
                    {sh.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <div className="field-label">
                <span>White Vinyl Border</span>
                <span className="field-value">{shell.borderWidth}px</span>
              </div>
              <input
                type="range"
                className="range-slider"
                min={0}
                max={22}
                value={shell.borderWidth}
                onChange={(e) => onChangeShell({ borderWidth: Number(e.target.value) })}
              />
            </div>

            <div>
              <div className="box-section-head">
                <span>Sticker Color Vibes</span>
              </div>
              <div className="peel-grid-2">
                {Object.values(STICKER_PALETTES).map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    className="mini-pill-btn"
                    style={{
                      height: 34,
                      justifyContent: 'flex-start',
                      background: shell.palette === pal.id ? 'var(--sunny)' : '#ffffff',
                    }}
                    onClick={() =>
                      onChangeShell({
                        palette: pal.id as PaletteId,
                        backgroundOverride: undefined,
                        accentOverride: undefined,
                      })
                    }
                  >
                    <span
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        background: pal.surface,
                        border: '1.5px solid #23202A',
                        display: 'inline-grid',
                        placeItems: 'center',
                      }}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: pal.accent,
                        }}
                      />
                    </span>
                    <span>{pal.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="toggle-row">
              <span>Show CoinGecko Tag</span>
              <input
                type="checkbox"
                checked={shell.showAttribution}
                onChange={(e) => onChangeShell({ showAttribution: e.target.checked })}
              />
            </label>

            <div>
              <div className="box-section-head">
                <span>Viral Starter Templates</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {STARTER_RECIPES.map((recipe) => (
                  <button
                    key={recipe.id}
                    type="button"
                    className="peel-tile"
                    style={{ alignItems: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
                    onClick={() => onApplyRecipe(recipe)}
                  >
                    <div className="peel-tile-name">{recipe.name}</div>
                    <div className="export-item-sub">{recipe.tagline}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* TAB 6: VIRAL MEME PACK SHEET */}
        {activeTab === 'sheet' && (
          <>
            <button
              type="button"
              className="toy-btn toy-btn-sunny toy-btn-sm"
              style={{ width: '100%' }}
              disabled={generatingPack}
              onClick={() => onGenerateNftPack(activeNftId)}
            >
              <Wand2 size={14} />
              <span>
                {generatingPack ? 'Generating…' : `Auto-Fill 6-Pack (${activeNftId.split('-')[0]})`}
              </span>
            </button>

            <div className="field-group">
              <div className="field-label">
                <span>Pack Sheet Name</span>
                <span className="field-value">{packItems.length}/30</span>
              </div>
              <input
                type="text"
                className="play-input"
                value={packName}
                maxLength={60}
                onChange={(e) => onChangePackName(e.target.value)}
              />
            </div>

            <div className="segmented">
              {(['webp', 'png', 'svg', 'all'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={`seg-btn ${packFormat === fmt ? 'active' : ''}`}
                  onClick={() => setPackFormat(fmt)}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="toy-btn toy-btn-berry toy-btn-sm"
                style={{ flex: 1 }}
                onClick={onAddCurrentToPack}
              >
                + Stick Current
              </button>
              <button
                type="button"
                className="toy-btn toy-btn-green toy-btn-sm"
                style={{ flex: 1 }}
                disabled={packItems.length === 0 || exportingPack}
                onClick={handleDownloadPack}
              >
                <Download size={13} />
                <span>{exportingPack ? 'Zipping…' : 'ZIP Pack'}</span>
              </button>
            </div>

            <button
              type="button"
              className="toy-btn toy-btn-sm"
              style={{ width: '100%' }}
              onClick={onOpenTelegramPublish}
            >
              <Send size={13} />
              <span>Push Pack to Telegram (t.me/addstickers)</span>
            </button>

            <div>
              <div className="box-section-head">
                <span>Meme Sticker Sheet</span>
                <button
                  type="button"
                  className="mini-pill-btn"
                  onClick={() =>
                    setPackBg((b) => (b === 'cobalt' ? 'dark' : b === 'dark' ? 'cream' : 'cobalt'))
                  }
                >
                  Mat: {packBg}
                </button>
              </div>

              {packItems.length === 0 ? (
                <div className="drag-hint-banner">
                  <FolderHeart size={16} />
                  <span>
                    Hit &ldquo;Auto-Fill 6-Pack&rdquo; or &ldquo;Stick to Pack&rdquo; to build a
                    Telegram/Discord meme pack!
                  </span>
                </div>
              ) : (
                <div className="pack-grid">
                  {packItems.map((entry) => {
                    const thumbSvg = renderStickerSvg(entry.spec, entry.resolvedSnapshot, {
                      size: 140,
                      includeGuides: false,
                      imageProxyPrefix: IMAGE_PROXY_PREFIX,
                    });
                    const bg =
                      packBg === 'cobalt' ? '#2F6BFF' : packBg === 'dark' ? '#1E1F26' : '#FFF6E5';
                    return (
                      <div className="pack-card" key={entry.id}>
                        <div
                          className="pack-thumb"
                          style={{ background: bg }}
                          onClick={() => onLoadPackItem(entry)}
                          title="Tap to remix on the desk"
                          dangerouslySetInnerHTML={{ __html: thumbSvg }}
                        />
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 4,
                          }}
                        >
                          <span className="peel-tile-name" style={{ fontSize: 11 }}>
                            {entry.spec.title}
                          </span>
                          <button
                            type="button"
                            className="mini-pill-btn"
                            style={{ padding: '0 6px', height: 22 }}
                            onClick={() => onRemovePackItem(entry.id)}
                            title="Remove"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
});
