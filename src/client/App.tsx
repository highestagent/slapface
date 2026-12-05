import { useCallback, useEffect, useState } from 'react';
import {
  buildRemixUrl,
  type ExportFormat,
  type ResolvedCoinData,
  type ResolvedTrendingItem,
} from '../shared/sticker';
import { ApiModal } from './components/ApiModal';
import { BotDeployModal } from './components/BotDeployModal';
import { StickerBox } from './components/StickerBox';
import { StickerCanvas } from './components/StickerCanvas';
import { TopBar } from './components/TopBar';
import {
  fetchTopCoins,
  fetchTrending,
  renderStickerDownload,
  triggerBlobDownload,
} from './lib/api';
import { useStudioStore, type DragDropPayload } from './state/useStudioStore';

export function App() {
  const studio = useStudioStore();
  const [exporting, setExporting] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [botModalTab, setBotModalTab] = useState<'telegram' | 'discord' | 'test' | null>(null);
  const [vsCurrency, setVsCurrency] = useState('usd');
  const [topCoins, setTopCoins] = useState<ResolvedCoinData[]>([]);
  const [trendingNfts, setTrendingNfts] = useState<ResolvedTrendingItem[]>([]);

  useEffect(() => {
    fetchTopCoins(vsCurrency, 12)
      .then(setTopCoins)
      .catch(() => setTopCoins([]));
  }, [vsCurrency]);

  useEffect(() => {
    fetchTrending()
      .then((res) => setTrendingNfts(res.nfts))
      .catch(() => setTrendingNfts([]));
  }, []);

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
    },
    [studio],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (apiModalOpen) setApiModalOpen(false);
        else if (botModalTab) setBotModalTab(null);
        else {
          studio.setSelectedLayerId(null);
          studio.setTunerOpen(false);
        }
        return;
      }

      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }

      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) studio.redo();
        else studio.undo();
      } else if (mod && event.key.toLowerCase() === 'd' && studio.selectedLayerId) {
        event.preventDefault();
        studio.duplicateLayer(studio.selectedLayerId);
      } else if (mod && event.key.toLowerCase() === 'e') {
        event.preventDefault();
        void handleExport('webp');
      } else if ((event.key === 'Backspace' || event.key === 'Delete') && studio.selectedLayerId) {
        event.preventDefault();
        studio.removeLayer(studio.selectedLayerId);
      } else if (
        studio.selectedLayerId &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)
      ) {
        event.preventDefault();
        const layer = studio.spec.layers.find((l) => l.id === studio.selectedLayerId);
        if (!layer) return;
        const step = event.shiftKey ? 12 : 4;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        studio.updateLayer(layer.id, {
          x: Math.max(36, Math.min(476, (layer.x ?? 256) + dx)),
          y: Math.max(36, Math.min(476, (layer.y ?? 256) + dy)),
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [apiModalOpen, botModalTab, handleExport, studio]);

  return (
    <div className="desk-root">
      <TopBar
        title={studio.spec.title}
        onTitleChange={studio.setTitle}
        health={studio.health}
        packCount={studio.packItems.length}
        crafterRank={studio.crafterRank}
        exporting={exporting}
        onOpenSheet={() => studio.setActiveTab('sheet')}
        onSurpriseMe={() => studio.surpriseMe(topCoins)}
        onOpenBots={(tab = 'telegram') => setBotModalTab(tab)}
        onOpenApi={() => setApiModalOpen(true)}
        onExport={handleExport}
        onCopyPng={() => void handleCopyPng()}
        onCopyRemixUrl={() => void handleCopyRemixUrl()}
        onShareX={() => void handleShareX()}
        onAddToPack={studio.addCurrentToPack}
      />

      <div className="desk-body">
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
          onAutoMoodNft={(id) => void studio.runAutoMoodForNft(id)}
          onFloorBattle={(leftId, rightId) => void studio.runFloorBattle(leftId, rightId)}
          runningViral={studio.runningViral}
          onOpenTelegramPublish={() => setBotModalTab('telegram')}
          onApplyRecipe={studio.applyRecipe}
          packName={studio.packName}
          packItems={studio.packItems}
          onChangePackName={studio.setPackName}
          onAddCurrentToPack={studio.addCurrentToPack}
          onRemovePackItem={studio.removeFromPack}
          onLoadPackItem={studio.loadFromPack}
          onNotify={studio.showToast}
          sourceError={studio.sourceError}
        />

        <StickerCanvas
          spec={studio.spec}
          resolvedSources={studio.resolvedSources}
          selectedLayerId={studio.selectedLayerId}
          tunerOpen={studio.tunerOpen}
          mat={studio.mat}
          showGuides={studio.showGuides}
          canUndo={studio.canUndo}
          canRedo={studio.canRedo}
          loadingSources={studio.loadingSources}
          bursts={studio.bursts}
          onSelectLayer={studio.setSelectedLayerId}
          onToggleTuner={(open) =>
            studio.setTunerOpen((prev) => (open === undefined ? !prev : open))
          }
          onDropPayload={studio.ensureSourceAndDrop}
          onSnapshotHistory={studio.snapshotHistory}
          onUpdateLayerLive={studio.updateLayerLive}
          onUpdateLayer={studio.updateLayer}
          onDuplicateLayer={studio.duplicateLayer}
          onRemoveLayer={studio.removeLayer}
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

      {studio.toast && <div className="play-toast">{studio.toast}</div>}
    </div>
  );
}
