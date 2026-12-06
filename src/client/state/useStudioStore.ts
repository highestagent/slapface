import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DOODLE_CATALOG,
  STARTER_RECIPES,
  clampGroupDelta,
  createSticker,
  decodeRemixToken,
  formatSignedPercent,
  generateNftMemePack,
  getMemecoinTicker,
  removeLayersById,
  type DataSourceSpec,
  type DoodleKind,
  type PaletteId,
  type ResolvedCoinData,
  type ResolvedSourceMap,
  type ShellConfig,
  type StickerFinish,
  type StickerLayer,
  type StickerRecipe,
  type StickerShape,
  type StickerSpec,
} from '../../shared/sticker';
import {
  fetchAutoMood,
  fetchFloorBattle,
  fetchHealth,
  fetchMemecoinAutoMood,
  fetchMemecoinFlip,
  fetchMemecoinMilestone,
  fetchMemecoinRaidPack,
  fetchSharedSticker,
  resolveSources,
  type ApiHealthResponse,
} from '../lib/api';

export type BoxTab = 'nfts' | 'memes' | 'coins' | 'data' | 'style' | 'sheet';
export type DeskMat = 'cobalt' | 'cream' | 'pink' | 'mint' | 'alpha' | 'dark';

export interface PackEntry {
  id: string;
  spec: StickerSpec;
  resolvedSnapshot: ResolvedSourceMap;
  savedAt: string;
}

export interface SparkleBurst {
  id: number;
  xPct: number;
  yPct: number;
}

export type DragDropPayload =
  | { kind: 'coin'; id: string; vsCurrency?: string; withPrice?: boolean; customImageUrl?: string }
  | {
      kind: 'onchain';
      network: string;
      address: string;
      withPrice?: boolean;
      customImageUrl?: string;
    }
  | { kind: 'nft'; id: string; withFloor?: boolean }
  | { kind: 'doodle'; doodle: DoodleKind; color?: string }
  | {
      kind: 'stamp';
      text: string;
      tone: 'emerald' | 'ink' | 'coral' | 'amber' | 'violet' | 'berry' | 'sky';
    }
  | { kind: 'caption'; text: string; color?: string }
  | { kind: 'layer'; layerType: StickerLayer['type']; sourceSpec?: DataSourceSpec };

const PACK_STORAGE_KEY = 'slapface.pack.v3';
const LEGACY_PACK_STORAGE_KEY = 'geckostamp.pack.v3';
const XP_STORAGE_KEY = 'slapface.xp.v1';
const LEGACY_XP_STORAGE_KEY = 'geckostamp.xp.v1';
const MAX_HISTORY = 40;

/** Shown when an export, share or pack action is tried on a canvas with no stickers. */
export const EMPTY_CANVAS_MESSAGE = 'Canvas is empty. Drop a sticker in first ✨';
const CANVAS_CLEARED_MESSAGE = 'Canvas cleared. Press ⌘Z to undo';

function loadStoredPack(): PackEntry[] {
  try {
    const raw =
      localStorage.getItem(PACK_STORAGE_KEY) ?? localStorage.getItem(LEGACY_PACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PackEntry[]) : [];
  } catch {
    return [];
  }
}

function loadStoredXp(): number {
  try {
    const stored =
      localStorage.getItem(XP_STORAGE_KEY) ?? localStorage.getItem(LEGACY_XP_STORAGE_KEY);
    const raw = stored !== null ? Number(stored) : Number.NaN;
    return Number.isFinite(raw) && raw >= 0 ? raw : 30;
  } catch {
    return 30;
  }
}

function makeLayerId(type: StickerLayer['type']): string {
  return `${type}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getCrafterRank(xp: number): { level: number; label: string; progressPct: number } {
  const levels = [
    { min: 0, label: 'Meme Rookie' },
    { min: 90, label: 'Floor Sweeper' },
    { min: 210, label: 'Sticker Wizard' },
    { min: 360, label: 'Viral Legend' },
    { min: 560, label: 'NFT Meme Lord' },
  ];
  let idx = 0;
  for (let i = 0; i < levels.length; i += 1) {
    if (xp >= levels[i]!.min) idx = i;
  }
  const current = levels[idx]!;
  const next = levels[idx + 1];
  const progressPct = next
    ? Math.min(100, Math.round(((xp - current.min) / (next.min - current.min)) * 100))
    : 100;
  return { level: idx + 1, label: current.label, progressPct };
}

export function createFreeformLayer(
  type: StickerLayer['type'],
  fallbackSourceId: string,
  pos: { x: number; y: number },
  overrides?: Partial<StickerLayer>,
): StickerLayer {
  const id = makeLayerId(type);
  const clampX = Math.max(48, Math.min(464, Math.round(pos.x)));
  const clampY = Math.max(48, Math.min(464, Math.round(pos.y)));

  let base: StickerLayer;
  switch (type) {
    case 'asset-image':
      base = {
        id,
        type: 'asset-image',
        visible: true,
        sourceId: fallbackSourceId,
        variant: 'logo',
        mask: fallbackSourceId.startsWith('nft:') ? 'squircle' : 'circle',
        size: 138,
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: Math.round((Math.random() - 0.5) * 10),
      };
      break;
    case 'identity':
      base = {
        id,
        type: 'identity',
        visible: true,
        sourceId: fallbackSourceId,
        showSymbol: true,
        showRank: true,
        showChain: true,
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: -2,
      };
      break;
    case 'price':
      base = {
        id,
        type: 'price',
        visible: true,
        sourceId: fallbackSourceId,
        currencyMode: fallbackSourceId.startsWith('nft:') ? 'native' : 'usd',
        splitDecimals: true,
        size: 'md',
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: -2,
      };
      break;
    case 'delta':
      base = {
        id,
        type: 'delta',
        visible: true,
        sourceId: fallbackSourceId,
        timeframe: '24h',
        style: 'pill',
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: 6,
      };
      break;
    case 'sparkline':
      base = {
        id,
        type: 'sparkline',
        visible: true,
        sourceId: fallbackSourceId,
        fillArea: true,
        showDot: true,
        strokeWidth: 3.5,
        height: 64,
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: 0,
      };
      break;
    case 'stats':
      base = {
        id,
        type: 'stats',
        visible: true,
        sourceId: fallbackSourceId,
        metrics: fallbackSourceId.startsWith('nft:')
          ? ['volume_24h', 'holders']
          : fallbackSourceId === 'global'
            ? ['fear_greed', 'market_cap', 'btc_dominance']
            : ['market_cap', 'volume_24h'],
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: 0,
      };
      break;
    case 'trending-strip':
      base = {
        id,
        type: 'trending-strip',
        visible: true,
        sourceId: fallbackSourceId,
        maxItems: 3,
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: 0,
      };
      break;
    case 'caption':
      base = {
        id,
        type: 'caption',
        visible: true,
        text: 'SWEEP IT!',
        font: 'bubbly',
        size: 34,
        align: 'center',
        pill: false,
        color: '#FFD43B',
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: -4,
      };
      break;
    case 'stamp':
      base = {
        id,
        type: 'stamp',
        visible: true,
        text: 'LFG!!',
        tone: 'berry',
        rotation: -9,
        variant: 'solid',
        placement: 'top-right',
        x: clampX,
        y: clampY,
        scale: 1,
      };
      break;
    case 'doodle':
      base = {
        id,
        type: 'doodle',
        visible: true,
        kind: 'laser-eyes',
        size: 112,
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: 0,
      };
      break;
    case 'mcap-milestone':
      base = {
        id,
        type: 'mcap-milestone',
        visible: true,
        sourceId: fallbackSourceId,
        style: 'bar',
        x: clampX,
        y: clampY,
        scale: 1,
        rotation: 0,
      };
      break;
  }

  return { ...base, ...overrides } as StickerLayer;
}

function loadInitialSpecFromRemix(): { spec: StickerSpec; fromRemix: boolean } {
  try {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#s=')) {
      const decoded = decodeRemixToken(window.location.hash);
      if (decoded) return { spec: decoded, fromRemix: true };
    }
  } catch {
    // ignore malformed hash
  }
  return { spec: STARTER_RECIPES[0]!.spec, fromRemix: false };
}

export function useStudioStore() {
  const boot = useRef(loadInitialSpecFromRemix());

  const [spec, setSpecState] = useState<StickerSpec>(boot.current.spec);
  const [fromRemix, setFromRemix] = useState(boot.current.fromRemix);
  const [past, setPast] = useState<StickerSpec[]>([]);
  const [future, setFuture] = useState<StickerSpec[]>([]);
  const [selectedLayerIds, setSelectedLayerIds] = useState<string[]>([]);
  const [tunerOpen, setTunerOpen] = useState(false);

  const selectedLayerId = selectedLayerIds.length === 1 ? (selectedLayerIds[0] ?? null) : null;

  const setSelectedLayerId = useCallback((id: string | null) => {
    setSelectedLayerIds(id ? [id] : []);
  }, []);

  const toggleLayerSelection = useCallback((id: string) => {
    setSelectedLayerIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setTunerOpen(false);
  }, []);

  const selectAllLayers = useCallback(() => {
    const visibleIds = spec.layers.filter((l) => l.visible).map((l) => l.id);
    if (visibleIds.length === 0) return;
    setSelectedLayerIds(visibleIds);
    setTunerOpen(false);
  }, [spec.layers]);

  const toggleSelectAllLayers = useCallback(() => {
    const visibleIds = spec.layers.filter((l) => l.visible).map((l) => l.id);
    if (visibleIds.length === 0) return;
    setSelectedLayerIds((prev) => {
      const allSelected = visibleIds.every((id) => prev.includes(id));
      return allSelected ? [] : visibleIds;
    });
    setTunerOpen(false);
  }, [spec.layers]);

  const [activeTab, setActiveTab] = useState<BoxTab>('nfts');
  const [mat, setMat] = useState<DeskMat>('cobalt');
  const [showGuides, setShowGuides] = useState(false);

  const [resolvedSources, setResolvedSources] = useState<ResolvedSourceMap>({});
  const [loadingSources, setLoadingSources] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [health, setHealth] = useState<ApiHealthResponse | null>(null);

  const [packName, setPackName] = useState('pudgy-meme-pack');
  const [packItems, setPackItems] = useState<PackEntry[]>(() => loadStoredPack());
  const [generatingPack, setGeneratingPack] = useState(false);
  const [runningViral, setRunningViral] = useState(false);
  const [customMascotUrl, setCustomMascotUrl] = useState<string | null>(null);
  const [useMascotInRaid, setUseMascotInRaid] = useState(true);
  const [xp, setXp] = useState<number>(() => loadStoredXp());
  const [bursts, setBursts] = useState<SparkleBurst[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const burstSeq = useRef(1);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const triggerBurst = useCallback((xPct = 50, yPct = 50) => {
    const id = burstSeq.current++;
    setBursts((prev) => [...prev.slice(-4), { id, xPct, yPct }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 680);
  }, []);

  const awardXp = useCallback((amount: number) => {
    setXp((prev) => {
      const next = prev + amount;
      try {
        localStorage.setItem(XP_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PACK_STORAGE_KEY, JSON.stringify(packItems));
    } catch {
      // ignore
    }
  }, [packItems]);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const initialQueryLoadedRef = useRef(false);

  useEffect(() => {
    if (boot.current.fromRemix) {
      showToast('Loaded shared Remix meme — swap any NFT to counter-meme! 🔥');
    }

    if (!initialQueryLoadedRef.current && typeof window !== 'undefined') {
      initialQueryLoadedRef.current = true;
      const params = new URLSearchParams(window.location.search);
      const shareId = params.get('m')?.trim();
      const nftSlug = params.get('nft')?.trim();
      const vsPair = params.get('vs')?.trim();
      const coinQuery = params.get('coin')?.trim();
      const flipPair = params.get('flip')?.trim();

      if (shareId) {
        fetchSharedSticker(shareId)
          .then((res) => {
            setSpecState(res.spec);
            setFromRemix(true);
            setSelectedLayerIds([]);
            setTunerOpen(false);
            triggerBurst(50, 50);
            showToast('Loaded shared SlapFace meme — swap any NFT or coin to remix! 🔥');
          })
          .catch(() => {
            showToast('That shared link expired — cook a fresh meme right here! ✨');
          });
      } else if (flipPair) {
        const [left, right] = flipPair.split(',').map((s) => s.trim());
        if (left && right) {
          void fetchMemecoinFlip(left, right)
            .then((battle) => {
              setSpecState(structuredClone(battle.spec));
              setResolvedSources((prev) => ({
                ...prev,
                [battle.leftSource.sourceId]: battle.left,
                [battle.rightSource.sourceId]: battle.right,
              }));
              setFromRemix(true);
              setSelectedLayerIds([]);
              setTunerOpen(false);
              triggerBurst(50, 46);
              showToast(
                `⚔️ ${getMemecoinTicker(battle.left)} vs ${getMemecoinTicker(battle.right)} · ${battle.flipLabel}`,
              );
            })
            .catch(() => undefined);
        }
      } else if (coinQuery) {
        void fetchMemecoinAutoMood(coinQuery)
          .then((result) => {
            setSpecState(structuredClone(result.spec));
            setResolvedSources((prev) => ({
              ...prev,
              [result.sourceSpec.sourceId]: result.token,
            }));
            setFromRemix(true);
            setSelectedLayerIds([]);
            setTunerOpen(false);
            triggerBurst(50, 48);
            showToast(
              `${result.mood.emoji} Loaded ${getMemecoinTicker(result.token)} Raid Sticker — remix away!`,
            );
          })
          .catch(() => undefined);
      } else if (vsPair) {
        const [left, right] = vsPair.split(',').map((s) => s.trim());
        if (left && right) {
          void fetchFloorBattle(left, right)
            .then((battle) => {
              setSpecState(structuredClone(battle.spec));
              setResolvedSources((prev) => ({
                ...prev,
                [`nft:${battle.left.id}`]: battle.left,
                [`nft:${battle.right.id}`]: battle.right,
              }));
              setFromRemix(true);
              setSelectedLayerIds([]);
              setTunerOpen(false);
              triggerBurst(50, 46);
              showToast(`⚔️ ${battle.left.name} vs ${battle.right.name} — counter-meme it!`);
            })
            .catch(() => undefined);
        }
      } else if (nftSlug) {
        void fetchAutoMood(nftSlug)
          .then((result) => {
            setSpecState(structuredClone(result.spec));
            setResolvedSources((prev) => ({ ...prev, [`nft:${result.nft.id}`]: result.nft }));
            setFromRemix(true);
            setSelectedLayerIds([]);
            setTunerOpen(false);
            triggerBurst(50, 48);
            showToast(`${result.mood.emoji} Loaded ${result.nft.name} Auto-Mood — remix away!`);
          })
          .catch(() => undefined);
      }
    }

    const onHashChange = () => {
      if (!window.location.hash.startsWith('#s=')) return;
      const decoded = decodeRemixToken(window.location.hash);
      if (decoded) {
        setSpecState(decoded);
        setFromRemix(true);
        setSelectedLayerId(null);
        setTunerOpen(false);
        triggerBurst(50, 50);
        showToast('Loaded shared Remix meme — drop your NFT to counter-meme! 🔥');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [setSelectedLayerId, showToast, triggerBurst]);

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

  const snapshotHistory = useCallback(() => {
    setSpecState((current) => {
      setPast((hist) => [...hist.slice(-(MAX_HISTORY - 1)), structuredClone(current)]);
      setFuture([]);
      return current;
    });
  }, []);

  const updateLayerLive = useCallback((id: string, patch: Record<string, unknown>) => {
    setSpecState((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) =>
        layer.id === id ? ({ ...layer, ...patch } as StickerLayer) : layer,
      ),
    }));
  }, []);

  const updateLayersLive = useCallback((patches: Record<string, Record<string, unknown>>) => {
    setSpecState((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) => {
        const patch = patches[layer.id];
        return patch ? ({ ...layer, ...patch } as StickerLayer) : layer;
      }),
    }));
  }, []);

  const translateLayers = useCallback(
    (ids: string[], dx: number, dy: number) => {
      if (ids.length === 0 || (dx === 0 && dy === 0)) return;
      const idSet = new Set(ids);
      commitSpec((prev) => {
        const targets = prev.layers.filter((l) => idSet.has(l.id));
        if (targets.length === 0) return prev;
        const clamped = clampGroupDelta(
          targets.map((l) => ({ x: l.x ?? 256, y: l.y ?? 256 })),
          dx,
          dy,
        );
        if (clamped.dx === 0 && clamped.dy === 0) return prev;
        return {
          ...prev,
          layers: prev.layers.map((layer) =>
            idSet.has(layer.id)
              ? ({
                  ...layer,
                  x: Math.round((layer.x ?? 256) + clamped.dx),
                  y: Math.round((layer.y ?? 256) + clamped.dy),
                } as StickerLayer)
              : layer,
          ),
        };
      });
    },
    [commitSpec],
  );

  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1]!;
      setSpecState((current) => {
        setFuture((f) => [current, ...f]);
        return previous;
      });
      setSelectedLayerIds((ids) => ids.filter((id) => previous.layers.some((l) => l.id === id)));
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
      setSelectedLayerIds((ids) => ids.filter((id) => next.layers.some((l) => l.id === id)));
      return prevFuture.slice(1);
    });
  }, []);

  const applyRecipe = useCallback(
    (recipe: StickerRecipe) => {
      commitSpec(() => structuredClone(recipe.spec));
      setSelectedLayerId(null);
      setTunerOpen(false);
      triggerBurst(50, 50);
      awardXp(10);
      showToast(`Popped "${recipe.name}" onto desk ✨`);
    },
    [awardXp, commitSpec, showToast, triggerBurst],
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

  const ensureSourceAndDrop = useCallback(
    (payload: DragDropPayload, pos: { x: number; y: number }) => {
      if (spec.layers.length >= 16) {
        showToast('Sticker is full (16 layers max) — delete one to add more!');
        return;
      }

      const primaryType: StickerLayer['type'] =
        payload.kind === 'coin' || payload.kind === 'onchain' || payload.kind === 'nft'
          ? 'asset-image'
          : payload.kind === 'doodle'
            ? 'doodle'
            : payload.kind === 'stamp'
              ? 'stamp'
              : payload.kind === 'caption'
                ? 'caption'
                : payload.layerType;

      const createdId = makeLayerId(primaryType);
      const isMashupBonus =
        ((payload.kind === 'coin' || payload.kind === 'onchain') &&
          spec.sources.some((s) => s.kind === 'nft')) ||
        (payload.kind === 'nft' &&
          spec.sources.some((s) => s.kind === 'coin' || s.kind === 'onchain'));

      commitSpec((prev) => {
        if (prev.layers.length >= 16) return prev;
        const nextSources = [...prev.sources];
        const nextLayers = [...prev.layers];

        const upsertSource = (src: DataSourceSpec): string => {
          if (!nextSources.some((s) => s.sourceId === src.sourceId)) {
            if (nextSources.length < 6) {
              nextSources.push(src);
            }
          }
          return src.sourceId;
        };

        if (payload.kind === 'coin') {
          const sid = upsertSource({
            sourceId: `coin:${payload.id}`,
            kind: 'coin',
            id: payload.id,
            vsCurrency: payload.vsCurrency ?? 'usd',
          });
          const imgLayer = createFreeformLayer('asset-image', sid, pos, {
            id: createdId,
            size: 122,
            mask: 'circle',
            ...(payload.customImageUrl ? { customImageUrl: payload.customImageUrl } : {}),
          });
          nextLayers.push(imgLayer);
          if (payload.withPrice && nextLayers.length < 16) {
            nextLayers.push(
              createFreeformLayer('price', sid, { x: pos.x, y: pos.y + 82 }, { size: 'md' }),
            );
          }
        } else if (payload.kind === 'onchain') {
          const cleanNet = payload.network.toLowerCase();
          const sid = upsertSource({
            sourceId: `onchain:${cleanNet}:${payload.address.slice(0, 8)}`,
            kind: 'onchain',
            network: cleanNet,
            address: payload.address,
          });
          const imgLayer = createFreeformLayer('asset-image', sid, pos, {
            id: createdId,
            size: 132,
            mask: 'circle',
            ...(payload.customImageUrl ? { customImageUrl: payload.customImageUrl } : {}),
          });
          nextLayers.push(imgLayer);
          if (payload.withPrice && nextLayers.length < 16) {
            nextLayers.push(
              createFreeformLayer(
                'price',
                sid,
                { x: pos.x, y: pos.y + 86 },
                { currencyMode: 'mcap', size: 'md', label: 'MCAP' },
              ),
            );
          }
        } else if (payload.kind === 'nft') {
          const sid = upsertSource({
            sourceId: `nft:${payload.id}`,
            kind: 'nft',
            id: payload.id,
          });
          const imgLayer = createFreeformLayer('asset-image', sid, pos, {
            id: createdId,
            size: 146,
            mask: 'squircle',
          });
          nextLayers.push(imgLayer);
          if (payload.withFloor && nextLayers.length < 16) {
            nextLayers.push(
              createFreeformLayer(
                'price',
                sid,
                { x: pos.x, y: pos.y + 92 },
                {
                  currencyMode: 'native',
                  size: 'sm',
                  label: 'FLOOR',
                },
              ),
            );
          }
        } else if (payload.kind === 'doodle') {
          const meta = DOODLE_CATALOG.find((d) => d.kind === payload.doodle);
          const doodleLayer = createFreeformLayer('doodle', '', pos, {
            id: createdId,
            kind: payload.doodle,
            size: meta?.defaultSize ?? 88,
            color: payload.color,
            rotation: meta?.category === 'meme-prop' ? 0 : Math.round((Math.random() - 0.5) * 18),
          });
          nextLayers.push(doodleLayer);
        } else if (payload.kind === 'stamp') {
          const stampLayer = createFreeformLayer('stamp', '', pos, {
            id: createdId,
            text: payload.text,
            tone: payload.tone,
            rotation: Math.round((Math.random() - 0.5) * 18),
          });
          nextLayers.push(stampLayer);
        } else if (payload.kind === 'caption') {
          const captionLayer = createFreeformLayer('caption', '', pos, {
            id: createdId,
            text: payload.text,
            color: payload.color ?? '#FFD43B',
            font: 'bubbly',
            size: 34,
            rotation: Math.round((Math.random() - 0.5) * 12),
          });
          nextLayers.push(captionLayer);
        } else if (payload.kind === 'layer') {
          let sid = nextSources[0]?.sourceId ?? 'nft:pudgy-penguins';
          if (payload.sourceSpec) {
            sid = upsertSource(payload.sourceSpec);
          } else if (payload.layerType === 'trending-strip') {
            sid = upsertSource({
              sourceId: 'trending:nfts',
              kind: 'trending',
              category: 'nfts',
              limit: 3,
            });
          } else if (nextSources.length === 0) {
            sid = upsertSource({
              sourceId: 'nft:pudgy-penguins',
              kind: 'nft',
              id: 'pudgy-penguins',
            });
          }
          const layer = createFreeformLayer(payload.layerType, sid, pos, { id: createdId });
          nextLayers.push(layer);
        }

        return {
          ...prev,
          layout: 'freeform',
          sources: nextSources,
          layers: nextLayers,
        };
      });

      setSelectedLayerId(createdId);
      triggerBurst((pos.x / 512) * 100, (pos.y / 512) * 100);
      if (isMashupBonus) {
        awardXp(25);
        showToast('Coin × NFT Mashup Combo! +25 XP ✨');
      } else {
        awardXp(10);
      }
    },
    [awardXp, commitSpec, showToast, spec.layers.length, spec.sources, triggerBurst],
  );

  /**
   * 1-Click Viral NFT 6-Pack Generator!
   * Builds 6 expressive reaction memes for any CoinGecko NFT, resolves live artwork + floor,
   * loads the pack onto the Sheet tab, and opens sticker #1 on the desk ready to customize!
   */
  const generateMemePackForNft = useCallback(
    async (nftId: string, displayName?: string) => {
      setGeneratingPack(true);
      try {
        const source: DataSourceSpec = { sourceId: `nft:${nftId}`, kind: 'nft', id: nftId };
        const resolved = await resolveSources([source]);
        const nftData = resolved[source.sourceId];
        const cleanName = nftData?.kind === 'nft' ? nftData.name : (displayName ?? nftId);
        const generated = generateNftMemePack(nftId, cleanName);

        const now = new Date().toISOString();
        const entries: PackEntry[] = generated.map((s, idx) => ({
          id: `meme-${nftId}-${Date.now().toString(36)}-${idx}`,
          spec: s,
          resolvedSnapshot: resolved,
          savedAt: now,
        }));

        setPackName(`${nftId}-meme-pack`);
        setPackItems(entries);
        commitSpec(() => structuredClone(generated[0]!));
        setResolvedSources(resolved);
        setSelectedLayerId(null);
        setTunerOpen(false);
        setActiveTab('sheet');
        triggerBurst(50, 48);
        awardXp(50);
        showToast(`Built 6-Sticker "${cleanName}" Meme Pack! +50 XP 🔥`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not build meme pack for that NFT');
      } finally {
        setGeneratingPack(false);
      }
    },
    [awardXp, commitSpec, showToast, triggerBurst],
  );

  const runAutoMoodForNft = useCallback(
    async (nftId: string) => {
      setRunningViral(true);
      try {
        const result = await fetchAutoMood(nftId);
        commitSpec(() => structuredClone(result.spec));
        setResolvedSources((prev) => ({ ...prev, [`nft:${result.nft.id}`]: result.nft }));
        setSelectedLayerId(null);
        setTunerOpen(false);
        setFromRemix(false);
        triggerBurst(50, 48);
        awardXp(20);
        showToast(
          `${result.mood.emoji} ${result.mood.label} (${formatSignedPercent(result.change24h)} 24h) — Vibe Synced! +20 XP`,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Auto-Mood failed for that NFT');
      } finally {
        setRunningViral(false);
      }
    },
    [awardXp, commitSpec, showToast, triggerBurst],
  );

  const runFloorBattle = useCallback(
    async (leftId: string, rightId: string) => {
      setRunningViral(true);
      try {
        const battle = await fetchFloorBattle(leftId, rightId);
        commitSpec(() => structuredClone(battle.spec));
        setResolvedSources((prev) => ({
          ...prev,
          [`nft:${battle.left.id}`]: battle.left,
          [`nft:${battle.right.id}`]: battle.right,
        }));
        setSelectedLayerId(null);
        setTunerOpen(false);
        setFromRemix(false);
        triggerBurst(50, 46);
        awardXp(35);
        showToast(`⚔️ ${battle.headline} ${battle.left.name} vs ${battle.right.name}! +35 XP`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not start Floor Battle');
      } finally {
        setRunningViral(false);
      }
    },
    [awardXp, commitSpec, showToast, triggerBurst],
  );

  const patchSpecWithMascot = useCallback(
    (inputSpec: StickerSpec, mascotUri: string | undefined): StickerSpec => {
      if (!mascotUri) return structuredClone(inputSpec);
      const clone = structuredClone(inputSpec);
      const firstImg = clone.layers.find((l) => l.type === 'asset-image');
      if (firstImg && firstImg.type === 'asset-image') {
        firstImg.customImageUrl = mascotUri;
      }
      return clone;
    },
    [],
  );

  const runMemecoinAutoMood = useCallback(
    async (query: string, mascotOverride?: string) => {
      setRunningViral(true);
      try {
        const result = await fetchMemecoinAutoMood(query);
        const mascot =
          mascotOverride ?? (useMascotInRaid ? (customMascotUrl ?? undefined) : undefined);
        commitSpec(() => patchSpecWithMascot(result.spec, mascot));
        setResolvedSources((prev) => ({
          ...prev,
          [result.sourceSpec.sourceId]: result.token,
        }));
        setSelectedLayerId(null);
        setTunerOpen(false);
        setFromRemix(false);
        triggerBurst(50, 48);
        awardXp(20);
        showToast(
          `${result.mood.emoji} ${getMemecoinTicker(result.token)} ${result.mood.label} (${formatSignedPercent(result.change24h)} 24h) +20 XP`,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not load that memecoin or CA');
      } finally {
        setRunningViral(false);
      }
    },
    [
      awardXp,
      commitSpec,
      customMascotUrl,
      patchSpecWithMascot,
      setSelectedLayerId,
      showToast,
      triggerBurst,
      useMascotInRaid,
    ],
  );

  const generateMemecoinRaidPackForQuery = useCallback(
    async (query: string, mascotOverride?: string) => {
      setGeneratingPack(true);
      try {
        const mascot =
          mascotOverride ?? (useMascotInRaid ? (customMascotUrl ?? undefined) : undefined);
        const res = await fetchMemecoinRaidPack(query, mascot);
        const ticker = getMemecoinTicker(res.token);
        const resolvedMap: ResolvedSourceMap = { [res.sourceSpec.sourceId]: res.token };
        const now = new Date().toISOString();
        const slug = `${res.token.symbol.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'meme'}-raid-pack`;

        const entries: PackEntry[] = res.stickers.map((s, idx) => ({
          id: `raid-${slug}-${Date.now().toString(36)}-${idx}`,
          spec: s,
          resolvedSnapshot: resolvedMap,
          savedAt: now,
        }));

        setPackName(slug);
        setPackItems(entries);
        commitSpec(() => structuredClone(res.stickers[0]!));
        setResolvedSources(resolvedMap);
        setSelectedLayerId(null);
        setTunerOpen(false);
        setActiveTab('sheet');
        triggerBurst(50, 48);
        awardXp(50);
        showToast(`🚀 Cooked 6-Sticker ${ticker} Raid Pack! +50 XP`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not build Raid Pack for that CA');
      } finally {
        setGeneratingPack(false);
      }
    },
    [
      awardXp,
      commitSpec,
      customMascotUrl,
      setSelectedLayerId,
      showToast,
      triggerBurst,
      useMascotInRaid,
    ],
  );

  const runMemecoinFlip = useCallback(
    async (leftQuery: string, rightQuery: string) => {
      setRunningViral(true);
      try {
        const battle = await fetchMemecoinFlip(leftQuery, rightQuery);
        commitSpec(() => structuredClone(battle.spec));
        setResolvedSources((prev) => ({
          ...prev,
          [battle.leftSource.sourceId]: battle.left,
          [battle.rightSource.sourceId]: battle.right,
        }));
        setSelectedLayerId(null);
        setTunerOpen(false);
        setFromRemix(false);
        triggerBurst(50, 46);
        awardXp(35);
        showToast(
          `⚔️ ${getMemecoinTicker(battle.left)} vs ${getMemecoinTicker(battle.right)} · ${battle.flipLabel}! +35 XP`,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not launch Flippening battle');
      } finally {
        setRunningViral(false);
      }
    },
    [awardXp, commitSpec, setSelectedLayerId, showToast, triggerBurst],
  );

  const runMemecoinMilestone = useCallback(
    async (query: string, customTargetUsd?: number, mascotOverride?: string) => {
      setRunningViral(true);
      try {
        const res = await fetchMemecoinMilestone(query, customTargetUsd);
        const mascot =
          mascotOverride ?? (useMascotInRaid ? (customMascotUrl ?? undefined) : undefined);
        commitSpec(() => patchSpecWithMascot(res.spec, mascot));
        setResolvedSources((prev) => ({
          ...prev,
          [res.sourceSpec.sourceId]: res.token,
        }));
        setSelectedLayerId(null);
        setTunerOpen(false);
        setFromRemix(false);
        triggerBurst(50, 48);
        awardXp(25);
        showToast(
          `🎯 ${getMemecoinTicker(res.token)} → ${res.milestone.targetLabel} (${res.milestone.progressPct}%)! +25 XP`,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not build MCAP milestone sticker');
      } finally {
        setRunningViral(false);
      }
    },
    [
      awardXp,
      commitSpec,
      customMascotUrl,
      patchSpecWithMascot,
      setSelectedLayerId,
      showToast,
      triggerBurst,
      useMascotInRaid,
    ],
  );

  const applyCustomMascotToCanvas = useCallback(
    (dataUri: string) => {
      setCustomMascotUrl(dataUri);
      let touchedId: string | null = null;
      commitSpec((prev) => {
        const existingImg = prev.layers.find((l) => l.type === 'asset-image');
        if (existingImg) {
          touchedId = existingImg.id;
          return {
            ...prev,
            layers: prev.layers.map((l) =>
              l.id === existingImg.id && l.type === 'asset-image'
                ? { ...l, customImageUrl: dataUri }
                : l,
            ),
          };
        }
        const fallbackSource = prev.sources[0]?.sourceId ?? 'coin:pepe';
        const nextSources =
          prev.sources.length > 0
            ? prev.sources
            : [{ sourceId: 'coin:pepe', kind: 'coin' as const, id: 'pepe', vsCurrency: 'usd' }];
        const newLayer = createFreeformLayer(
          'asset-image',
          fallbackSource,
          { x: 256, y: 236 },
          { size: 152, mask: 'circle', customImageUrl: dataUri },
        );
        touchedId = newLayer.id;
        return {
          ...prev,
          layout: 'freeform',
          sources: nextSources,
          layers: [...prev.layers, newLayer],
        };
      });
      if (touchedId) setSelectedLayerId(touchedId);
      triggerBurst(50, 46);
      awardXp(25);
      showToast('🎭 Slapped your custom mascot onto the sticker! +25 XP');
    },
    [awardXp, commitSpec, setSelectedLayerId, showToast, triggerBurst],
  );

  const loadSpecDirectly = useCallback(
    (nextSpec: StickerSpec, message?: string) => {
      commitSpec(() => structuredClone(nextSpec));
      setSelectedLayerId(null);
      setTunerOpen(false);
      triggerBurst(50, 50);
      if (message) showToast(message);
    },
    [commitSpec, showToast, triggerBurst],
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
      const { clearsCanvas } = removeLayersById(spec, [id]);
      commitSpec((prev) => removeLayersById(prev, [id]).spec);
      setSelectedLayerIds((prev) => prev.filter((item) => item !== id));
      if (selectedLayerId === id) {
        setTunerOpen(false);
      }
      if (clearsCanvas) showToast(CANVAS_CLEARED_MESSAGE);
    },
    [commitSpec, selectedLayerId, showToast, spec],
  );

  const removeLayers = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const { clearsCanvas } = removeLayersById(spec, ids);
      commitSpec((prev) => removeLayersById(prev, ids).spec);
      setSelectedLayerIds([]);
      setTunerOpen(false);
      if (clearsCanvas) showToast(CANVAS_CLEARED_MESSAGE);
    },
    [commitSpec, showToast, spec],
  );

  const duplicateLayer = useCallback(
    (id: string) => {
      const original = spec.layers.find((l) => l.id === id);
      if (!original || spec.layers.length >= 16) return;
      const copyId = makeLayerId(original.type);
      commitSpec((prev) => {
        if (prev.layers.length >= 16) return prev;
        const idx = prev.layers.findIndex((l) => l.id === id);
        if (idx < 0) return prev;
        const sourceLayer = prev.layers[idx]!;
        const copy: StickerLayer = {
          ...structuredClone(sourceLayer),
          id: copyId,
          x: Math.min(450, (sourceLayer.x ?? 256) + 26),
          y: Math.min(450, (sourceLayer.y ?? 256) + 22),
        };
        const nextLayers = [...prev.layers];
        nextLayers.splice(idx + 1, 0, copy);
        return { ...prev, layers: nextLayers };
      });
      setSelectedLayerIds([copyId]);
    },
    [commitSpec, spec.layers],
  );

  const duplicateLayers = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const originals = spec.layers.filter((l) => idSet.has(l.id));
      if (originals.length === 0) return;
      const available = 16 - spec.layers.length;
      if (available <= 0) {
        showToast('Sticker is full (16 layers max) — delete one to duplicate!');
        return;
      }
      const toClone = originals.slice(0, available);
      const newIds = toClone.map((l) => makeLayerId(l.type));
      commitSpec((prev) => {
        const room = 16 - prev.layers.length;
        if (room <= 0) return prev;
        const copies: StickerLayer[] = toClone.slice(0, room).map((layer, idx) => ({
          ...structuredClone(layer),
          id: newIds[idx]!,
          x: Math.min(456, (layer.x ?? 256) + 24),
          y: Math.min(456, (layer.y ?? 256) + 20),
        }));
        return { ...prev, layers: [...prev.layers, ...copies] };
      });
      setSelectedLayerIds(newIds);
      setTunerOpen(false);
    },
    [commitSpec, showToast, spec.layers],
  );

  const shiftLayerOrder = useCallback(
    (id: string, direction: 'front' | 'back') => {
      commitSpec((prev) => {
        const idx = prev.layers.findIndex((l) => l.id === id);
        if (idx < 0) return prev;
        const nextLayers = [...prev.layers];
        const [item] = nextLayers.splice(idx, 1);
        if (!item) return prev;
        if (direction === 'front') nextLayers.push(item);
        else nextLayers.unshift(item);
        return { ...prev, layers: nextLayers };
      });
    },
    [commitSpec],
  );

  const clearCanvas = useCallback(() => {
    const fresh = createSticker({ title: 'Blank Meme Sticker', layout: 'freeform' })
      .useNft('pudgy-penguins')
      .shell({ shape: 'freeform', palette: 'candy-pop', finish: 'vinyl', borderWidth: 14 })
      .addAssetImage({
        sourceId: 'nft:pudgy-penguins',
        mask: 'squircle',
        size: 154,
        x: 256,
        y: 230,
      })
      .addCaption({
        text: 'DROP PROPS!',
        font: 'bubbly',
        size: 30,
        color: '#FF5C93',
        x: 256,
        y: 356,
        rotation: -2,
      })
      .build();
    commitSpec(() => fresh);
    setSelectedLayerId(null);
    setTunerOpen(false);
    showToast('Fresh sticker canvas ready — drop meme props on!');
  }, [commitSpec, showToast]);

  const surpriseMe = useCallback(
    (liveCoins: ResolvedCoinData[]) => {
      const nftPool = [
        'pudgy-penguins',
        'bored-ape-yacht-club',
        'milady-maker',
        'mad-lads',
        'cryptopunks',
        'azuki',
      ];
      const coinPool = liveCoins.length
        ? liveCoins.slice(0, 8).map((c) => c.id)
        : ['bitcoin', 'ethereum', 'solana', 'pepe'];
      const faceProps: Array<{ kind: DoodleKind; dx: number; dy: number; size: number }> = [
        { kind: 'laser-eyes', dx: 12, dy: -16, size: 132 },
        { kind: 'shades', dx: 0, dy: -20, size: 108 },
        { kind: 'tears', dx: 0, dy: 18, size: 116 },
        { kind: 'crown', dx: -10, dy: -96, size: 86 },
        { kind: 'clown-nose', dx: 0, dy: 8, size: 54 },
      ];
      const sideCharms: DoodleKind[] = [
        'money-wings',
        'question',
        'sweat',
        'anger',
        'sparkles',
        'rocket',
        'diamond',
        'flame',
        'gecko',
      ];
      const shapes: StickerShape[] = ['freeform', 'cloud-puff', 'scalloped-seal', 'speech-bubble'];
      const palettes: PaletteId[] = [
        'candy-pop',
        'butter-mint',
        'bubblegum',
        'sky-bounce',
        'obsidian-gold',
      ];
      const finishes: StickerFinish[] = ['vinyl', 'gloss', 'holo', 'outline'];
      const memes = [
        'SWEEP IT!',
        'LFG!!',
        'U SOLD?!',
        "I'M FINE",
        'WEN FLOOR?',
        'DIAMOND PAWS',
        'GM WHALES!',
        'COOKED',
      ];
      const colors = ['#FF5C93', '#FFD43B', '#22C55E', '#38BDF8', '#FF2A55'];

      const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
      const nftId = pick(nftPool);
      const prop = pick(faceProps);
      const charm = pick(sideCharms);
      const addCoinBadge = Math.random() > 0.55;
      const coinId = pick(coinPool);

      const builder = createSticker({
        title: `${nftId.split('-')[0]!.toUpperCase()} Meme`,
        layout: 'freeform',
      })
        .useNft(nftId)
        .shell({
          shape: pick(shapes),
          palette: pick(palettes),
          finish: pick(finishes),
          borderWidth: 14,
        })
        .addCaption({
          text: pick(memes),
          font: 'bubbly',
          size: 36,
          color: pick(colors),
          x: 256,
          y: 98,
          rotation: Math.round((Math.random() - 0.5) * 14),
        })
        .addAssetImage({
          sourceId: `nft:${nftId}`,
          mask: 'squircle',
          size: 156,
          x: 252,
          y: 234,
          rotation: -4,
        })
        .addDoodle({
          kind: prop.kind,
          size: prop.size,
          x: 252 + prop.dx,
          y: 234 + prop.dy,
          rotation: -4,
        })
        .addDoodle({ kind: charm, size: 80, x: 380, y: 164, rotation: 14 })
        .addPrice({
          sourceId: `nft:${nftId}`,
          currencyMode: 'native',
          size: 'md',
          label: 'FLOOR',
          x: 256,
          y: 372,
          rotation: 2,
        })
        .addDelta({ sourceId: `nft:${nftId}`, timeframe: '24h', x: 134, y: 318, rotation: -8 });

      if (addCoinBadge) {
        builder.useCoin(coinId, { vsCurrency: 'usd' }).addAssetImage({
          sourceId: `coin:${coinId}`,
          mask: 'circle',
          size: 74,
          x: 132,
          y: 168,
          rotation: -12,
        });
      }

      commitSpec(() => builder.build());
      setSelectedLayerId(null);
      setTunerOpen(false);
      triggerBurst(50, 48);
      awardXp(15);
      showToast('🎲 Rolled a fresh viral NFT meme! +15 XP');
    },
    [awardXp, commitSpec, showToast, triggerBurst],
  );

  const addCurrentToPack = useCallback(() => {
    if (spec.layers.length === 0) {
      showToast(EMPTY_CANVAS_MESSAGE);
      return;
    }
    const entry: PackEntry = {
      id: `pack-${Date.now().toString(36)}`,
      spec: structuredClone(spec),
      resolvedSnapshot: structuredClone(resolvedSources),
      savedAt: new Date().toISOString(),
    };
    setPackItems((prev) => [...prev.slice(-29), entry]);
    triggerBurst(50, 50);
    awardXp(30);
    showToast(`Stuck "${spec.title}" to your Meme Sheet! +30 XP ⭐`);
  }, [awardXp, resolvedSources, showToast, spec, triggerBurst]);

  const removeFromPack = useCallback((id: string) => {
    setPackItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadFromPack = useCallback(
    (entry: PackEntry) => {
      commitSpec(() => structuredClone(entry.spec));
      setSelectedLayerId(null);
      setTunerOpen(false);
      triggerBurst(50, 50);
      showToast(`Peeled "${entry.spec.title}" onto the desk`);
    },
    [commitSpec, showToast, triggerBurst],
  );

  return {
    spec,
    selectedLayerId,
    selectedLayerIds,
    setSelectedLayerId,
    setSelectedLayerIds,
    toggleLayerSelection,
    selectAllLayers,
    toggleSelectAllLayers,
    tunerOpen,
    setTunerOpen,
    activeTab,
    setActiveTab,
    mat,
    setMat,
    showGuides,
    setShowGuides,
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
    ensureSourceAndDrop,
    generateMemePackForNft,
    generatingPack,
    runAutoMoodForNft,
    runFloorBattle,
    runMemecoinAutoMood,
    generateMemecoinRaidPackForQuery,
    runMemecoinFlip,
    runMemecoinMilestone,
    customMascotUrl,
    setCustomMascotUrl,
    useMascotInRaid,
    setUseMascotInRaid,
    applyCustomMascotToCanvas,
    runningViral,
    loadSpecDirectly,
    fromRemix,
    dismissRemixBanner: () => setFromRemix(false),
    snapshotHistory,
    updateLayerLive,
    updateLayersLive,
    translateLayers,
    updateLayer,
    removeLayer,
    removeLayers,
    duplicateLayer,
    duplicateLayers,
    shiftLayerOrder,
    clearCanvas,
    surpriseMe,
    packName,
    setPackName,
    packItems,
    addCurrentToPack,
    removeFromPack,
    loadFromPack,
    xp,
    crafterRank: getCrafterRank(xp),
    bursts,
    toast,
    showToast,
  };
}
