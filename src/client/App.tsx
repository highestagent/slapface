import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Crown, FolderHeart, Palette, Smile, Sparkles } from 'lucide-react';
import {
  buildRemixUrl,
  type ExportFormat,
  type ResolvedCoinData,
  type ResolvedTrendingItem,
} from '../shared/sticker';
import { StickerBox } from './components/StickerBox';
import { StickerCanvas } from './components/StickerCanvas';
import { TopBar } from './components/TopBar';
import {
  fetchTopCoins,
  fetchTrending,
  renderStickerDownload,
  triggerBlobDownload,
} from './lib/api';
import { useStudioStore, type BoxTab, type DragDropPayload } from './state/useStudioStore';

const ApiModal = lazy(() => import('./components/ApiModal').then((m) => ({ default: m.ApiModal })));
const BotDeployModal = lazy(() =>
  import('./components/BotDeployModal').then((m) => ({ default: m.BotDeployModal })),
);

const MOBILE_NAV_ITEMS: Array<{ id: BoxTab; label: string; icon: typeof Crown }> = [
  { id: 'nfts', label: 'NFTs', icon: Crown },
  { id: 'memes', label: 'Memes', icon: Smile },
  { id: 'coins', label: 'Coins', icon: Coins },
  { id: 'data', label: 'Data', icon: Sparkles },
  { id: 'style', label: 'Style', icon: Palette },
  { id: 'sheet', label: 'Pack', icon: FolderHeart },
];

export function App() {
  const studio = useStudioStore();
  const [exporting, setExporting] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [botModalTab, setBotModalTab] = useState<'telegram' | 'discord' | 'test' | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [vsCurrency, setVsCurrency] = useState('usd');
  const [topCoins, setTopCoins] = useState<ResolvedCoinData[]>([]);
  const [trendingNfts, setTrendingNfts] = useState<ResolvedTrendingItem[]>([]);
  const loadedCoinsCurrencyRef = useRef<string | null>(null);
  const trendingRequestedRef = useRef(false);

  const ensureTopCoins = useCallback((currency: string) => {
    if (loadedCoinsCurrencyRef.current === currency) return;
    loadedCoinsCurrencyRef.current = currency;
    fetchTopCoins(currency, 12)
      .then(setTopCoins)
      .catch(() => {
        loadedCoinsCurrencyRef.current = null;
        setTopCoins([]);
      });
  }, []);

  const ensureTrendingNfts = useCallback(() => {
    if (trendingRequestedRef.current) return;
    trendingRequestedRef.current = true;
    fetchTrending()
      .then((res) => setTrendingNfts(res.nfts))
      .catch(() => {
        trendingRequestedRef.current = false;
        setTrendingNfts([]);
      });
  }, []);

  // Defer topCoins network request until user visits the Coins tab
  useEffect(() => {
    if (studio.activeTab === 'coins') {
      ensureTopCoins(vsCurrency);
    }
  }, [ensureTopCoins, studio.activeTab, vsCurrency]);

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      setExporting(true);
      try {
        const targetSize = format === 'gif' || format === 'awebp' ? 384 : 512;
        const blob = await renderStickerDownload(studio.spec, format, targetSize);
        const slug =
          studio.spec.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'geckostamp';
        const ext = format === 'awebp' ? 'webp' : format;
        triggerBlobDownload(blob, `${slug}.${ext}`);
        studio.showToast(
          format === 'gif'
            ? 'Exported looping transparent Animated GIF! 🎞️'
            : format === 'awebp'
              ? 'Exported looping Animated WebP sticker! ✨'
              : `Peeled 512×512 ${format.toUpperCase()} ✨`,
        );
      } catch (err) {
        studio.showToast(err instanceof Error ? err.message : 'Export failed');
      } finally {
        setExporting(false);
      }
    },
    [studio],
  );

  const handleCopyRemixUrl = useCallback(async () => {
    const url = buildRemixUrl(window.location.origin, studio.spec);
    try {
      await navigator.clipboard.writeText(url);
      window.history.replaceState(null, '', `#${url.split('#')[1]}`);
      studio.showToast('Copied Remix Link — send to friends to counter-meme! 🔗');
    } catch {
      window.location.hash = url.split('#')[1] ?? '';
      studio.showToast('Remix link saved in address bar — copy URL to share! 🔗');
    }
  }, [studio]);

  const handleCopyPng = useCallback(async () => {
    setExporting(true);
    try {
      const blob = await renderStickerDownload(studio.spec, 'png', 512);
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        studio.showToast('Copied 512×512 PNG — paste right into X, Discord or TG! 🔥');
      } else {
        triggerBlobDownload(blob, 'geckostamp-meme.png');
        studio.showToast('Downloaded 512×512 PNG meme ✨');
      }
    } catch {
      studio.showToast('Clipboard blocked — downloading PNG instead');
      await handleExport('png');
    } finally {
      setExporting(false);
    }
  }, [handleExport, studio]);

  const handleShareX = useCallback(async () => {
    await handleCopyPng();
    const nft = studio.spec.sources.find((s) => s.kind === 'nft');
    const resolvedNft = nft ? studio.resolvedSources[nft.sourceId] : undefined;
    const floorNote =
      resolvedNft?.kind === 'nft' && resolvedNft.floorPriceNative !== null
        ? ` (Floor: ${resolvedNft.floorPriceNative.toFixed(2)} ${resolvedNft.nativeCurrencySymbol} live on @coingecko)`
        : ' powered by @coingecko';
    const remixUrl = buildRemixUrl(window.location.origin, studio.spec);
    const isPublicHost = !window.location.hostname.includes('localhost');
    const remixNote = isPublicHost ? `\nRemix with your NFT: ${remixUrl}` : '';
    const text = encodeURIComponent(
      `Just cooked "${studio.spec.title}"${floorNote} with GeckoStamp! Paste your meme below 👇${remixNote}`,
    );
    window.open(`https://x.com/intent/tweet?text=${text}`, '_blank', 'noopener,noreferrer');
  }, [handleCopyPng, studio.resolvedSources, studio.spec]);

  const handleQuickAdd = useCallback(
    (payload: DragDropPayload) => {
      const jitterX = Math.round((Math.random() - 0.5) * 90);
      const jitterY = Math.round((Math.random() - 0.5) * 90);
      studio.ensureSourceAndDrop(payload, { x: 256 + jitterX, y: 244 + jitterY });
      setMobileDrawerOpen(false);
    },
    [studio],
  );

  const handleAutoMood = useCallback(
    (id: string) => {
      setMobileDrawerOpen(false);
      void studio.runAutoMoodForNft(id);
    },
    [studio],
  );

  const handleFloorBattle = useCallback(
    (leftId: string, rightId: string) => {
      setMobileDrawerOpen(false);
      void studio.runFloorBattle(leftId, rightId);
    },
    [studio],
  );

  const handleMobileTabTap = useCallback(
    (tab: BoxTab) => {
      if (mobileDrawerOpen && studio.activeTab === tab) {
        setMobileDrawerOpen(false);
      } else {
        studio.setActiveTab(tab);
        setMobileDrawerOpen(true);
      }
    },
    [mobileDrawerOpen, studio],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (apiModalOpen) setApiModalOpen(false);
        else if (botModalTab) setBotModalTab(null);
        else if (mobileDrawerOpen) setMobileDrawerOpen(false);
        else {
          studio.setSelectedLayerIds([]);
          studio.setTunerOpen(false);
        }
        return;
      }

      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }

      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        studio.selectAllLayers();
      } else if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) studio.redo();
        else studio.undo();
      } else if (mod && event.key.toLowerCase() === 'd' && studio.selectedLayerIds.length > 0) {
        event.preventDefault();
        if (studio.selectedLayerIds.length > 1) {
          studio.duplicateLayers(studio.selectedLayerIds);
        } else if (studio.selectedLayerId) {
          studio.duplicateLayer(studio.selectedLayerId);
        }
      } else if (mod && event.key.toLowerCase() === 'e') {
        event.preventDefault();
        void handleExport('webp');
      } else if (
        (event.key === 'Backspace' || event.key === 'Delete') &&
        studio.selectedLayerIds.length > 0
      ) {
        event.preventDefault();
        if (studio.selectedLayerIds.length > 1) {
          studio.removeLayers(studio.selectedLayerIds);
        } else if (studio.selectedLayerId) {
          studio.removeLayer(studio.selectedLayerId);
        }
      } else if (
        studio.selectedLayerIds.length > 0 &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)
      ) {
        event.preventDefault();
        const step = event.shiftKey ? 12 : 4;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        studio.translateLayers(studio.selectedLayerIds, dx, dy);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [apiModalOpen, botModalTab, handleExport, mobileDrawerOpen, studio]);

  return (
    <div className="desk-root">
      <TopBar
        title={studio.spec.title}
        onTitleChange={studio.setTitle}
        health={studio.health}
        packCount={studio.packItems.length}
        crafterRank={studio.crafterRank}
        exporting={exporting}
        onOpenSheet={() => {
          studio.setActiveTab('sheet');
          setMobileDrawerOpen(true);
        }}
        onSurpriseMe={() => {
          setMobileDrawerOpen(false);
          studio.surpriseMe(topCoins);
        }}
        onOpenBots={(tab = 'telegram') => {
          setMobileDrawerOpen(false);
          setBotModalTab(tab);
        }}
        onOpenApi={() => {
          setMobileDrawerOpen(false);
          setApiModalOpen(true);
        }}
        onExport={handleExport}
        onCopyPng={() => void handleCopyPng()}
        onCopyRemixUrl={() => void handleCopyRemixUrl()}
        onShareX={() => void handleShareX()}
        onAddToPack={studio.addCurrentToPack}
      />

      <div className="desk-body">
        {mobileDrawerOpen && (
          <div
            className="mobile-sheet-backdrop"
            aria-hidden="true"
            onClick={() => setMobileDrawerOpen(false)}
          />
        )}

        <StickerBox
          activeTab={studio.activeTab}
          onSelectTab={studio.setActiveTab}
          activeSources={studio.spec.sources}
          topCoins={topCoins}
          trendingNfts={trendingNfts}
          vsCurrency={vsCurrency}
          onChangeCurrency={setVsCurrency}
          shell={studio.spec.shell}
          onChangeShell={studio.updateShell}
          onQuickAdd={handleQuickAdd}
          onGenerateNftPack={(id, name) => void studio.generateMemePackForNft(id, name)}
          generatingPack={studio.generatingPack}
          onAutoMoodNft={handleAutoMood}
          onFloorBattle={handleFloorBattle}
          runningViral={studio.runningViral}
          onOpenTelegramPublish={() => {
            setMobileDrawerOpen(false);
            setBotModalTab('telegram');
          }}
          onApplyRecipe={(recipe) => {
            studio.applyRecipe(recipe);
            setMobileDrawerOpen(false);
          }}
          packName={studio.packName}
          packItems={studio.packItems}
          onChangePackName={studio.setPackName}
          onAddCurrentToPack={studio.addCurrentToPack}
          onRemovePackItem={studio.removeFromPack}
          onLoadPackItem={(entry) => {
            studio.loadFromPack(entry);
            setMobileDrawerOpen(false);
          }}
          onNotify={studio.showToast}
          sourceError={studio.sourceError}
          mobileOpen={mobileDrawerOpen}
          onCloseMobile={() => setMobileDrawerOpen(false)}
          onNeedTrending={ensureTrendingNfts}
        />

        <StickerCanvas
          spec={studio.spec}
          resolvedSources={studio.resolvedSources}
          selectedLayerId={studio.selectedLayerId}
          selectedLayerIds={studio.selectedLayerIds}
          tunerOpen={studio.tunerOpen}
          mat={studio.mat}
          showGuides={studio.showGuides}
          canUndo={studio.canUndo}
          canRedo={studio.canRedo}
          loadingSources={studio.loadingSources}
          bursts={studio.bursts}
          onSelectLayer={studio.setSelectedLayerId}
          onSelectLayers={studio.setSelectedLayerIds}
          onToggleLayerSelection={studio.toggleLayerSelection}
          onSelectAllLayers={studio.selectAllLayers}
          onToggleSelectAllLayers={studio.toggleSelectAllLayers}
          onToggleTuner={(open) =>
            studio.setTunerOpen((prev) => (open === undefined ? !prev : open))
          }
          onDropPayload={studio.ensureSourceAndDrop}
          onSnapshotHistory={studio.snapshotHistory}
          onUpdateLayerLive={studio.updateLayerLive}
          onUpdateLayersLive={studio.updateLayersLive}
          onTranslateLayers={studio.translateLayers}
          onUpdateLayer={studio.updateLayer}
          onDuplicateLayer={studio.duplicateLayer}
          onDuplicateLayers={studio.duplicateLayers}
          onRemoveLayer={studio.removeLayer}
          onRemoveLayers={studio.removeLayers}
          onShiftLayerOrder={studio.shiftLayerOrder}
          onUndo={studio.undo}
          onRedo={studio.redo}
          onRefresh={studio.refreshSources}
          onChangeMat={studio.setMat}
          onSelectFinish={(finish) => studio.updateShell({ finish })}
          onSelectAnimation={(animation) => studio.updateShell({ animation })}
          onToggleGuides={() => studio.setShowGuides((g) => !g)}
          onClearCanvas={studio.clearCanvas}
          onCopyPng={() => void handleCopyPng()}
          onCopyRemixUrl={() => void handleCopyRemixUrl()}
          onSaveToPack={studio.addCurrentToPack}
          fromRemix={studio.fromRemix}
          onDismissRemix={studio.dismissRemixBanner}
        />
      </div>

      {/* Mobile Bottom Navigation Bar (visible <= 860px) */}
      <nav className="mobile-bottom-nav" aria-label="Sticker studio tabs">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = mobileDrawerOpen && studio.activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-btn ${isActive ? 'active' : ''}`}
              aria-expanded={isActive}
              onClick={() => handleMobileTabTap(item.id)}
            >
              <span className="mobile-nav-icon-wrap">
                <Icon size={18} aria-hidden="true" />
                {item.id === 'sheet' && studio.packItems.length > 0 && (
                  <span className="mobile-nav-badge">{studio.packItems.length}</span>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <Suspense fallback={null}>
        {apiModalOpen && <ApiModal spec={studio.spec} onClose={() => setApiModalOpen(false)} />}

        {botModalTab && (
          <BotDeployModal
            packName={studio.packName}
            packSpecs={studio.packItems.map((i) => i.spec)}
            currentSpec={studio.spec}
            initialTab={botModalTab}
            onLoadSpec={studio.loadSpecDirectly}
            onNotify={studio.showToast}
            onClose={() => setBotModalTab(null)}
          />
        )}
      </Suspense>

      {studio.toast && <div className="play-toast">{studio.toast}</div>}
    </div>
  );
}
