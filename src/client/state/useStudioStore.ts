import { useCallback, useEffect, useRef, useState } from 'react';
import {
  STARTER_RECIPES,
  type DataSourceSpec,
  type ResolvedSourceMap,
  type ShellConfig,
  type StickerLayer,
  type StickerRecipe,
  type StickerSpec,
} from '../../shared/sticker';
import { fetchHealth, resolveSources, type ApiHealthResponse } from '../lib/api';

export type RailTab = 'data' | 'blocks' | 'shell' | 'recipes' | 'pack';
export type CanvasBackdrop = 'paper' | 'alpha' | 'discord' | 'telegram';

export interface PackEntry {
  id: string;
  spec: StickerSpec;
  resolvedSnapshot: ResolvedSourceMap;
  savedAt: string;
}

const PACK_STORAGE_KEY = 'geckostamp.pack.v1';
const MAX_HISTORY = 40;

function loadStoredPack(): PackEntry[] {
  try {
    const raw = localStorage.getItem(PACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PackEntry[]) : [];
  } catch {
    return [];
  }
}

function makeLayerId(type: StickerLayer['type']): string {
  return `${type}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultLayer(
  type: StickerLayer['type'],
  fallbackSourceId: string,
): StickerLayer {
  const id = makeLayerId(type);
  switch (type) {
    case 'asset-image':
      return {
        id,
        type: 'asset-image',
        visible: true,
        sourceId: fallbackSourceId,
        variant: 'logo',
        mask: 'circle',
        size: 64,
        rotation: 0,
      };
    case 'identity':
      return {
        id,
        type: 'identity',
        visible: true,
        sourceId: fallbackSourceId,
        showSymbol: true,
        showRank: true,
        showChain: true,
        rotation: 0,
      };
    case 'price':
      return {
        id,
        type: 'price',
        visible: true,
        sourceId: fallbackSourceId,
        currencyMode: fallbackSourceId.startsWith('nft:') ? 'native' : 'usd',
        splitDecimals: true,
        size: 'lg',
        rotation: 0,
      };
    case 'delta':
      return {
        id,
        type: 'delta',
        visible: true,
        sourceId: fallbackSourceId,
        timeframe: '24h',
        style: 'pill',
        rotation: 0,
      };
    case 'sparkline':
      return {
        id,
        type: 'sparkline',
        visible: true,
        sourceId: fallbackSourceId,
        fillArea: true,
        showDot: true,
        strokeWidth: 3.5,
        height: 72,
        rotation: 0,
      };
    case 'stats':
      return {
        id,
        type: 'stats',
        visible: true,
        sourceId: fallbackSourceId,
        metrics: fallbackSourceId.startsWith('nft:')
          ? ['volume_24h', 'holders']
          : fallbackSourceId === 'global'
            ? ['fear_greed', 'market_cap', 'btc_dominance']
            : ['market_cap', 'volume_24h'],
        rotation: 0,
      };
    case 'trending-strip':
      return {
        id,
        type: 'trending-strip',
        visible: true,
        sourceId: fallbackSourceId,
        maxItems: 3,
        rotation: 0,
      };
    case 'caption':
      return {
        id,
        type: 'caption',
        visible: true,
        text: 'BULLISH VIBES',
        font: 'bubbly',
        size: 30,
        align: 'center',
        pill: false,
        rotation: -4,
      };
    case 'stamp':
      return {
        id,
        type: 'stamp',
        visible: true,
        text: 'LIVE',
        tone: 'emerald',
        rotation: -7,
        variant: 'solid',
        placement: 'top-right',
      };
    case 'doodle':
      return {
        id,
        type: 'doodle',
        visible: true,
        kind: 'sparkles',
        size: 82,
        rotation: 8,
      };
  }
}

export function useStudioStore() {
  const initialSpec = STARTER_RECIPES[0]!.spec;

  const [spec, setSpecState] = useState<StickerSpec>(initialSpec);
  const [past, setPast] = useState<StickerSpec[]>([]);
  const [future, setFuture] = useState<StickerSpec[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    initialSpec.layers[0]?.id ?? null,
  );
  const [activeTab, setActiveTab] = useState<RailTab>('data');
  const [backdrop, setBackdrop] = useState<CanvasBackdrop>('paper');
  const [showGuides, setShowGuides] = useState(false);
  const [tiltEnabled, setTiltEnabled] = useState(true);
  const [zoom, setZoom] = useState(100);

  const [resolvedSources, setResolvedSources] = useState<ResolvedSourceMap>({});
  const [loadingSources, setLoadingSources] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [health, setHealth] = useState<ApiHealthResponse | null>(null);

  const [packName, setPackName] = useState('my-gecko-pack');
  const [packItems, setPackItems] = useState<PackEntry[]>(() => loadStoredPack());
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PACK_STORAGE_KEY, JSON.stringify(packItems));
    } catch {
      // ignore quota errors
    }
  }, [packItems]);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const refreshSources = useCallback(async (sourcesToLoad: DataSourceSpec[]) => {
    if (sourcesToLoad.length === 0) {
      setResolvedSources({});
      return;
    }
    setLoadingSources(true);
    setSourceError(null);
    try {
      const resolved = await resolveSources(sourcesToLoad);
      setResolvedSources(resolved);
    } catch (err) {
      setSourceError(err instanceof Error ? err.message : 'Failed to load CoinGecko data');
    } finally {
      setLoadingSources(false);
    }
  }, []);

  const sourcesSignature = JSON.stringify(spec.sources);
  useEffect(() => {
    refreshSources(spec.sources);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourcesSignature]);

  const commitSpec = useCallback((updater: (prev: StickerSpec) => StickerSpec) => {
    setSpecState((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setPast((hist) => [...hist.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1]!;
      setSpecState((current) => {
        setFuture((f) => [current, ...f]);
        return previous;
      });
      return prevPast.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0]!;
      setSpecState((current) => {
        setPast((p) => [...p, current]);
        return next;
      });
      return prevFuture.slice(1);
    });
  }, []);

  const applyRecipe = useCallback(
    (recipe: StickerRecipe) => {
      commitSpec(() => structuredClone(recipe.spec));
      setSelectedLayerId(recipe.spec.layers[0]?.id ?? null);
      showToast(`Loaded "${recipe.name}" recipe`);
    },
    [commitSpec, showToast],
  );

  const setTitle = useCallback(
    (title: string) => {
      commitSpec((prev) => ({ ...prev, title }));
    },
    [commitSpec],
  );

  const updateShell = useCallback(
    (patch: Partial<ShellConfig>) => {
      commitSpec((prev) => ({
        ...prev,
        shell: { ...prev.shell, ...patch },
      }));
    },
    [commitSpec],
  );

  const bindSource = useCallback(
    (source: DataSourceSpec, options?: { replacePrimaryOfKind?: boolean }) => {
      commitSpec((prev) => {
        const exists = prev.sources.some((s) => s.sourceId === source.sourceId);
        if (exists) return prev;

        if (options?.replacePrimaryOfKind) {
          const existingIdx = prev.sources.findIndex((s) => s.kind === source.kind);
          if (existingIdx >= 0) {
            const oldSourceId = prev.sources[existingIdx]!.sourceId;
            const nextSources = [...prev.sources];
            nextSources[existingIdx] = source;
            const nextLayers = prev.layers.map((layer) =>
              'sourceId' in layer && layer.sourceId === oldSourceId
                ? ({ ...layer, sourceId: source.sourceId } as StickerLayer)
                : layer,
            );
            return { ...prev, sources: nextSources, layers: nextLayers };
          }
        }

        if (prev.sources.length >= 6) {
          return prev;
        }
        return { ...prev, sources: [...prev.sources, source] };
      });
      showToast(`Bound ${source.sourceId}`);
    },
    [commitSpec, showToast],
  );

  const removeSource = useCallback(
    (sourceId: string) => {
      commitSpec((prev) => {
        const remaining = prev.sources.filter((s) => s.sourceId !== sourceId);
        const fallbackId = remaining[0]?.sourceId ?? '';
        const nextLayers = prev.layers.map((layer) =>
          'sourceId' in layer && layer.sourceId === sourceId && fallbackId
            ? ({ ...layer, sourceId: fallbackId } as StickerLayer)
            : layer,
        );
        return { ...prev, sources: remaining, layers: nextLayers };
      });
    },
    [commitSpec],
  );

  const addLayer = useCallback(
    (type: StickerLayer['type'], explicitSourceId?: string) => {
      const targetSource =
        explicitSourceId ??
        (type === 'trending-strip'
          ? (spec.sources.find((s) => s.kind === 'trending')?.sourceId ?? 'trending:coins')
          : (spec.sources[0]?.sourceId ?? 'coin:bitcoin'));

      const newLayer = createDefaultLayer(type, targetSource);
      commitSpec((prev) => {
        if (prev.layers.length >= 12) return prev;
        const nextSources = [...prev.sources];
        if (type === 'trending-strip' && !nextSources.some((s) => s.sourceId === targetSource)) {
          nextSources.push({
            sourceId: 'trending:coins',
            kind: 'trending',
            category: 'coins',
            limit: 3,
          });
        }
        return {
          ...prev,
          sources: nextSources,
          layers: [...prev.layers, newLayer],
        };
      });
      setSelectedLayerId(newLayer.id);
    },
    [commitSpec, spec.sources],
  );

  const updateLayer = useCallback(
    (id: string, patch: Record<string, unknown>) => {
      commitSpec((prev) => ({
        ...prev,
        layers: prev.layers.map((layer) =>
          layer.id === id ? ({ ...layer, ...patch } as StickerLayer) : layer,
        ),
      }));
    },
    [commitSpec],
  );

  const removeLayer = useCallback(
    (id: string) => {
      commitSpec((prev) => {
        if (prev.layers.length <= 1) return prev;
        const nextLayers = prev.layers.filter((l) => l.id !== id);
        if (selectedLayerId === id) {
          setSelectedLayerId(nextLayers[0]?.id ?? null);
        }
        return { ...prev, layers: nextLayers };
      });
    },
    [commitSpec, selectedLayerId],
  );

  const duplicateLayer = useCallback(
    (id: string) => {
      commitSpec((prev) => {
        if (prev.layers.length >= 12) return prev;
        const idx = prev.layers.findIndex((l) => l.id === id);
        if (idx < 0) return prev;
        const original = prev.layers[idx]!;
        const copy: StickerLayer = {
          ...structuredClone(original),
          id: makeLayerId(original.type),
        };
        const nextLayers = [...prev.layers];
        nextLayers.splice(idx + 1, 0, copy);
        setSelectedLayerId(copy.id);
        return { ...prev, layers: nextLayers };
      });
    },
    [commitSpec],
  );

  const moveLayer = useCallback(
    (id: string, direction: 'up' | 'down') => {
      commitSpec((prev) => {
        const idx = prev.layers.findIndex((l) => l.id === id);
        if (idx < 0) return prev;
        const swapWith = direction === 'up' ? idx - 1 : idx + 1;
        if (swapWith < 0 || swapWith >= prev.layers.length) return prev;
        const nextLayers = [...prev.layers];
        const temp = nextLayers[idx]!;
        nextLayers[idx] = nextLayers[swapWith]!;
        nextLayers[swapWith] = temp;
        return { ...prev, layers: nextLayers };
      });
    },
    [commitSpec],
  );

  const addCurrentToPack = useCallback(() => {
    const entry: PackEntry = {
      id: `pack-${Date.now().toString(36)}`,
      spec: structuredClone(spec),
      resolvedSnapshot: structuredClone(resolvedSources),
      savedAt: new Date().toISOString(),
    };
    setPackItems((prev) => [...prev.slice(-29), entry]);
    showToast(`Added "${spec.title}" to pack`);
  }, [resolvedSources, showToast, spec]);

  const removeFromPack = useCallback((id: string) => {
    setPackItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadFromPack = useCallback(
    (entry: PackEntry) => {
      commitSpec(() => structuredClone(entry.spec));
      setSelectedLayerId(entry.spec.layers[0]?.id ?? null);
      showToast(`Loaded "${entry.spec.title}" onto canvas`);
    },
    [commitSpec, showToast],
  );

  return {
    spec,
    selectedLayerId,
    setSelectedLayerId,
    activeTab,
    setActiveTab,
    backdrop,
    setBackdrop,
    showGuides,
    setShowGuides,
    tiltEnabled,
    setTiltEnabled,
    zoom,
    setZoom,
    resolvedSources,
    loadingSources,
    sourceError,
    health,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undo,
    redo,
    refreshSources: () => refreshSources(spec.sources),
    applyRecipe,
    setTitle,
    updateShell,
    bindSource,
    removeSource,
    addLayer,
    updateLayer,
    removeLayer,
    duplicateLayer,
    moveLayer,
    packName,
    setPackName,
    packItems,
    addCurrentToPack,
    removeFromPack,
    loadFromPack,
    toast,
    showToast,
  };
}
