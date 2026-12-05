import { useEffect, useState } from 'react';
import type { ExportFormat } from '../shared/sticker';
import { BlocksDrawer } from './components/BlocksDrawer';
import { CanvasStage } from './components/CanvasStage';
import { DataDrawer } from './components/DataDrawer';
import { InspectorPanel } from './components/InspectorPanel';
import { LeftRail } from './components/LeftRail';
import { RecipesDrawer } from './components/RecipesDrawer';
import { ShellDrawer } from './components/ShellDrawer';
import { TopBar } from './components/TopBar';
import { renderStickerDownload, triggerBlobDownload } from './lib/api';
import { useStudioStore } from './state/useStudioStore';

export function App() {
  const studio = useStudioStore();
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        if (
          event.target instanceof HTMLInputElement ||
          event.target instanceof HTMLTextAreaElement
        ) {
          return;
        }
        event.preventDefault();
        if (event.shiftKey) {
          studio.redo();
        } else {
          studio.undo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studio]);

  const handleExport = async (format: ExportFormat) => {
    setExporting(true);
    try {
      const blob = await renderStickerDownload(studio.spec, format, 512);
      const slug =
        studio.spec.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'geckostamp';
      triggerBlobDownload(blob, `${slug}.${format}`);
      studio.showToast(`Exported 512×512 ${format.toUpperCase()}`);
    } catch (err) {
      studio.showToast(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="studio-root">
      <TopBar
        title={studio.spec.title}
        onTitleChange={studio.setTitle}
        health={studio.health}
        packCount={studio.packItems.length}
        exporting={exporting}
        onOpenPack={() => studio.setActiveTab('pack')}
        onOpenApi={() => studio.showToast('API drawer coming in Phase 6')}
        onExport={handleExport}
        onAddToPack={studio.addCurrentToPack}
      />

      <div className="studio-body">
        <LeftRail
          activeTab={studio.activeTab}
          packCount={studio.packItems.length}
          onSelectTab={studio.setActiveTab}
        />

        {studio.activeTab === 'data' && (
          <DataDrawer
            sources={studio.spec.sources}
            resolvedSources={studio.resolvedSources}
            loading={studio.loadingSources}
            error={studio.sourceError}
            onBindSource={studio.bindSource}
            onRemoveSource={studio.removeSource}
          />
        )}

        {studio.activeTab === 'blocks' && (
          <BlocksDrawer
            sources={studio.spec.sources}
            layerCount={studio.spec.layers.length}
            onAddLayer={studio.addLayer}
          />
        )}

        {studio.activeTab === 'shell' && (
          <ShellDrawer shell={studio.spec.shell} onChange={studio.updateShell} />
        )}

        {studio.activeTab === 'recipes' && <RecipesDrawer onApply={studio.applyRecipe} />}

        {studio.activeTab === 'pack' && (
          <aside className="drawer-panel">
            <div className="drawer-header">
              <div>
                <div className="drawer-title">Sticker Pack</div>
                <div className="drawer-subtitle">{studio.packItems.length} saved</div>
              </div>
            </div>
            <div className="drawer-scroll">
              <button type="button" className="btn btn-primary" onClick={studio.addCurrentToPack}>
                + Save Current Sticker to Pack
              </button>
            </div>
          </aside>
        )}

        <CanvasStage
          spec={studio.spec}
          resolvedSources={studio.resolvedSources}
          backdrop={studio.backdrop}
          showGuides={studio.showGuides}
          tiltEnabled={studio.tiltEnabled}
          zoom={studio.zoom}
          canUndo={studio.canUndo}
          canRedo={studio.canRedo}
          loadingSources={studio.loadingSources}
          onUndo={studio.undo}
          onRedo={studio.redo}
          onRefresh={studio.refreshSources}
          onToggleGuides={() => studio.setShowGuides((g) => !g)}
          onToggleTilt={() => studio.setTiltEnabled((t) => !t)}
          onChangeBackdrop={studio.setBackdrop}
          onChangeZoom={studio.setZoom}
          onSelectFinish={(finish) => studio.updateShell({ finish })}
        />

        <InspectorPanel
          layers={studio.spec.layers}
          sources={studio.spec.sources}
          selectedLayerId={studio.selectedLayerId}
          onSelectLayer={studio.setSelectedLayerId}
          onUpdateLayer={studio.updateLayer}
          onRemoveLayer={studio.removeLayer}
          onDuplicateLayer={studio.duplicateLayer}
          onMoveLayer={studio.moveLayer}
        />
      </div>

      {studio.toast && <div className="toast">{studio.toast}</div>}
    </div>
  );
}
