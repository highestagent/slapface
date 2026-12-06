import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  ClipboardCopy,
  Copy,
  Crosshair,
  Eraser,
  Film,
  Group,
  Link2,
  PackagePlus,
  Redo2,
  RefreshCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  ANIMATION_PRESETS,
  DOODLE_CATALOG,
  applyAnimationFrame,
  clampGroupDelta,
  computeGroupBounds,
  computeGroupRotatePatches,
  computeGroupScalePatches,
  findLayersInMarquee,
  getFreeformLayerBox,
  renderStickerSvg,
  type LayerBounds,
  type LayerOrigin,
  type ResolvedSourceMap,
  type StatMetric,
  type StickerAnimation,
  type StickerFinish,
  type StickerLayer,
  type StickerSpec,
} from '../../shared/sticker';
import { IMAGE_PROXY_PREFIX } from '../lib/api';
import { compressMascotFile } from '../lib/mascotUpload';
import type { DeskMat, DragDropPayload, SparkleBurst } from '../state/useStudioStore';
import { DRAG_MIME } from './StickerBox';

interface StickerCanvasProps {
  spec: StickerSpec;
  resolvedSources: ResolvedSourceMap;
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  tunerOpen: boolean;
  mat: DeskMat;
  showGuides: boolean;
  canUndo: boolean;
  canRedo: boolean;
  loadingSources: boolean;
  bursts: SparkleBurst[];
  onSelectLayer: (id: string | null) => void;
  onSelectLayers: (ids: string[]) => void;
  onToggleLayerSelection: (id: string) => void;
  onSelectAllLayers: () => void;
  onToggleSelectAllLayers: () => void;
  onToggleTuner: (open?: boolean) => void;
  onDropPayload: (payload: DragDropPayload, pos: { x: number; y: number }) => void;
  onSnapshotHistory: () => void;
  onUpdateLayerLive: (id: string, patch: Record<string, unknown>) => void;
  onUpdateLayersLive: (patches: Record<string, Record<string, unknown>>) => void;
  onTranslateLayers: (ids: string[], dx: number, dy: number) => void;
  onUpdateLayer: (id: string, patch: Record<string, unknown>) => void;
  onDuplicateLayer: (id: string) => void;
  onDuplicateLayers: (ids: string[]) => void;
  onRemoveLayer: (id: string) => void;
  onRemoveLayers: (ids: string[]) => void;
  onShiftLayerOrder: (id: string, dir: 'front' | 'back') => void;
  onUndo: () => void;
  onRedo: () => void;
  onRefresh: () => void;
  onChangeMat: (mat: DeskMat) => void;
  onSelectFinish: (finish: StickerFinish) => void;
  onSelectAnimation: (animation: StickerAnimation) => void;
  onToggleGuides: () => void;
  onClearCanvas: () => void;
  onCopyPng: () => void;
  onCopyRemixUrl: () => void;
  onSaveToPack: () => void;
  fromRemix: boolean;
  onDismissRemix: () => void;
}

const MAT_DOTS: Array<{ id: DeskMat; label: string; style: string }> = [
  { id: 'cobalt', label: 'Cobalt Pop', style: '#2F6BFF' },
  { id: 'cream', label: 'Warm Cream', style: '#FFF2D6' },
  { id: 'pink', label: 'Baby Pink', style: '#FFB8D9' },
  { id: 'mint', label: 'Mint Sheet', style: '#9DF0C4' },
  {
    id: 'alpha',
    label: 'Transparent Grid',
    style: 'repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%) 50% / 10px 10px',
  },
  { id: 'dark', label: 'Dark Chat', style: '#1E1F26' },
];

const FINISH_PILLS: Array<{ id: StickerFinish; label: string }> = [
  { id: 'vinyl', label: 'Vinyl' },
  { id: 'gloss', label: 'Gloss' },
  { id: 'holo', label: 'Holo' },
  { id: 'matte', label: 'Matte' },
  { id: 'outline', label: 'Comic' },
];

const ALL_METRICS: Array<{ id: StatMetric; label: string }> = [
  { id: 'market_cap', label: 'Mkt Cap' },
  { id: 'volume_24h', label: '24h Vol' },
  { id: 'rank', label: 'Rank' },
  { id: 'ath_change', label: 'ATH %' },
  { id: 'holders', label: 'Holders' },
  { id: 'supply', label: 'Supply' },
  { id: 'btc_dominance', label: 'BTC Dom' },
  { id: 'fear_greed', label: 'Fear & Greed' },
];

const TEXT_SWATCHES = ['#FF5C93', '#FFD43B', '#22C55E', '#38BDF8', '#A855F7', '#23202A', '#FFFFFF'];

const LAYER_TITLES: Record<StickerLayer['type'], string> = {
  'asset-image': 'Asset Sticker',
  identity: 'Name Pill',
  price: 'Price Bubble',
  delta: 'Mood Delta',
  sparkline: '7d Squiggle',
  stats: 'Stats Bubbles',
  'mcap-milestone': 'MCAP Goal Bar',
  'trending-strip': 'Trending Sheet',
  caption: 'Bubbly Text',
  stamp: 'Pop Stamp',
  doodle: 'Cute Charm',
};

const MCAP_GOAL_PRESETS: Array<{ label: string; usd: number | undefined }> = [
  { label: 'Auto', usd: undefined },
  { label: '$1M', usd: 1_000_000 },
  { label: '$10M', usd: 10_000_000 },
  { label: '$100M', usd: 100_000_000 },
  { label: '$1B', usd: 1_000_000_000 },
  { label: '$10B', usd: 10_000_000_000 },
];

type GestureState =
  | {
      mode: 'move';
      layerId: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      rect: DOMRect;
    }
  | {
      mode: 'move-group';
      origins: LayerOrigin[];
      groupCenterX: number;
      groupCenterY: number;
      startClientX: number;
      startClientY: number;
      rect: DOMRect;
      moved: boolean;
      historySnapshotted: boolean;
    }
  | {
      mode: 'scale';
      layerId: string;
      centerX: number;
      centerY: number;
      startDist: number;
      origScale: number;
      rect: DOMRect;
    }
  | {
      mode: 'scale-group';
      origins: LayerOrigin[];
      centerX: number;
      centerY: number;
      startDist: number;
      rect: DOMRect;
    }
  | {
      mode: 'rotate';
      layerId: string;
      centerX: number;
      centerY: number;
      startAngle: number;
      origRotation: number;
      rect: DOMRect;
    }
  | {
      mode: 'rotate-group';
      origins: LayerOrigin[];
      centerX: number;
      centerY: number;
      startAngle: number;
      rect: DOMRect;
    }
  | {
      mode: 'marquee';
      startSvgX: number;
      startSvgY: number;
      rect: DOMRect;
      moved: boolean;
    };

export function StickerCanvas({
  spec,
  resolvedSources,
  selectedLayerId,
  selectedLayerIds,
  tunerOpen,
  mat,
  showGuides,
  canUndo,
  canRedo,
  loadingSources,
  bursts,
  onSelectLayer,
  onSelectLayers,
  onToggleLayerSelection,
  onSelectAllLayers,
  onToggleSelectAllLayers,
  onToggleTuner,
  onDropPayload,
  onSnapshotHistory,
  onUpdateLayerLive,
  onUpdateLayersLive,
  onTranslateLayers,
  onUpdateLayer,
  onDuplicateLayer,
  onDuplicateLayers,
  onRemoveLayer,
  onRemoveLayers,
  onShiftLayerOrder,
  onUndo,
  onRedo,
  onRefresh,
  onChangeMat,
  onSelectFinish,
  onSelectAnimation,
  onToggleGuides,
  onClearCanvas,
  onCopyPng,
  onCopyRemixUrl,
  onSaveToPack,
  fromRemix,
  onDismissRemix,
}: StickerCanvasProps) {
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<GestureState | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [marqueeRect, setMarqueeRect] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [animPhase, setAnimPhase] = useState(0);
  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden,
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window === 'undefined'
      ? false
      : window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionPref = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onMotionPref);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      mq.removeEventListener('change', onMotionPref);
      if (rafIdRef.current !== null) window.cancelAnimationFrame(rafIdRef.current);
    };
  }, []);

  const activeAnimation = spec.shell.animation ?? 'none';
  const isPlayingMotion =
    activeAnimation !== 'none' &&
    selectedLayerIds.length === 0 &&
    !inlineEditId &&
    pageVisible &&
    !prefersReducedMotion;

  useEffect(() => {
    if (!isPlayingMotion) {
      setAnimPhase(0);
      return;
    }
    const timer = window.setInterval(() => {
      setAnimPhase((p) => (p + 0.1) % 1);
    }, 85);
    return () => window.clearInterval(timer);
  }, [isPlayingMotion]);

  const renderedSpec = useMemo(
    () => (isPlayingMotion ? applyAnimationFrame(spec, animPhase, 'none') : spec),
    [animPhase, isPlayingMotion, spec],
  );

  const svgMarkup = useMemo(
    () =>
      renderStickerSvg(renderedSpec, resolvedSources, {
        size: 512,
        includeGuides: showGuides,
        imageProxyPrefix: IMAGE_PROXY_PREFIX,
      }),
    [renderedSpec, resolvedSources, showGuides],
  );

  const visibleLayers = useMemo(() => spec.layers.filter((l) => l.visible), [spec.layers]);
  const selectedIdSet = useMemo(() => new Set(selectedLayerIds), [selectedLayerIds]);
  const selectedLayers = useMemo(
    () => visibleLayers.filter((l) => selectedIdSet.has(l.id)),
    [selectedIdSet, visibleLayers],
  );
  const isGroupSelected = selectedLayers.length > 1;
  const allSelected =
    visibleLayers.length > 0 && visibleLayers.every((layer) => selectedIdSet.has(layer.id));

  const selectedLayer =
    selectedLayers.length === 1 && selectedLayerId
      ? (selectedLayers.find((l) => l.id === selectedLayerId) ?? null)
      : null;

  const allLayerBoxes = useMemo<LayerBounds[]>(() => {
    if (spec.layout !== 'freeform') return [];
    return visibleLayers.map((layer) => getFreeformLayerBox(layer, resolvedSources));
  }, [resolvedSources, spec.layout, visibleLayers]);

  const selectedBoxes = useMemo<LayerBounds[]>(() => {
    if (spec.layout !== 'freeform' || selectedLayers.length === 0) return [];
    return allLayerBoxes.filter((box) => selectedIdSet.has(box.id));
  }, [allLayerBoxes, selectedIdSet, selectedLayers.length, spec.layout]);

  const selectedBox = selectedBoxes.length === 1 ? (selectedBoxes[0] ?? null) : null;
  const groupBounds = useMemo(
    () => (selectedBoxes.length > 1 ? computeGroupBounds(selectedBoxes, 10) : null),
    [selectedBoxes],
  );

  const captureGroupOrigins = (): LayerOrigin[] =>
    selectedLayers.map((l) => ({
      id: l.id,
      x: l.x ?? 256,
      y: l.y ?? 256,
      scale: l.scale ?? 1,
      rotation: l.rotation ?? 0,
    }));

  const clientToSvgPoint = (clientX: number, clientY: number) => {
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { x: 256, y: 256 };
    const x = ((clientX - rect.left) / rect.width) * 512;
    const y = ((clientY - rect.top) / rect.height) * 512;
    return { x, y };
  };

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!dragOver) setDragOver(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragOver(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragOver(false);
    const raw = event.dataTransfer.getData(DRAG_MIME);
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as DragDropPayload;
      const pt = clientToSvgPoint(event.clientX, event.clientY);
      const clampedX = Math.max(64, Math.min(448, pt.x));
      const clampedY = Math.max(64, Math.min(448, pt.y));
      onDropPayload(payload, { x: clampedX, y: clampedY });
    } catch {
      // ignore invalid drag payload
    }
  };

  const startGroupMoveGesture = (
    clientX: number,
    clientY: number,
    pointerId: number,
    bounds: NonNullable<typeof groupBounds>,
  ) => {
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    gestureRef.current = {
      mode: 'move-group',
      origins: captureGroupOrigins(),
      groupCenterX: bounds.cx,
      groupCenterY: bounds.cy,
      startClientX: clientX,
      startClientY: clientY,
      rect,
      moved: false,
      historySnapshotted: false,
    };
    artboardRef.current?.setPointerCapture(pointerId);
  };

  const handleGroupBoxPointerDown = (event: PointerEvent<SVGRectElement>) => {
    if (!groupBounds || spec.layout !== 'freeform') return;
    event.stopPropagation();
    setInlineEditId(null);

    if (event.shiftKey) {
      const elements = document.elementsFromPoint(event.clientX, event.clientY);
      const hitLayer = elements
        .map((el) => el.closest('[data-layer-id]'))
        .find((el): el is Element => el !== null);
      const hitId = hitLayer?.getAttribute('data-layer-id');
      if (hitId) {
        onToggleLayerSelection(hitId);
        return;
      }
    }

    startGroupMoveGesture(event.clientX, event.clientY, event.pointerId, groupBounds);
  };

  const handleSvgPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const target = event.target as Element | null;
    const layerGroup = target?.closest('[data-layer-id]');
    if (!layerGroup) {
      const rect = artboardRef.current?.getBoundingClientRect();
      if (spec.layout === 'freeform' && rect && rect.width > 0) {
        const startSvgX = ((event.clientX - rect.left) / rect.width) * 512;
        const startSvgY = ((event.clientY - rect.top) / rect.height) * 512;
        setInlineEditId(null);
        gestureRef.current = {
          mode: 'marquee',
          startSvgX,
          startSvgY,
          rect,
          moved: false,
        };
        artboardRef.current?.setPointerCapture(event.pointerId);
      } else {
        onSelectLayers([]);
        onToggleTuner(false);
        setInlineEditId(null);
      }
      return;
    }

    const layerId = layerGroup.getAttribute('data-layer-id');
    if (!layerId) return;
    const layer = spec.layers.find((l) => l.id === layerId);
    if (!layer) return;

    event.stopPropagation();
    setInlineEditId(null);

    if (event.shiftKey) {
      onToggleLayerSelection(layerId);
      return;
    }

    if (
      isGroupSelected &&
      selectedIdSet.has(layerId) &&
      groupBounds &&
      spec.layout === 'freeform'
    ) {
      startGroupMoveGesture(event.clientX, event.clientY, event.pointerId, groupBounds);
      return;
    }

    onSelectLayer(layerId);

    if (spec.layout !== 'freeform') return;

    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;

    onSnapshotHistory();
    gestureRef.current = {
      mode: 'move',
      layerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origX: layer.x ?? 256,
      origY: layer.y ?? 256,
      rect,
    };
    artboardRef.current?.setPointerCapture(event.pointerId);
  };

  const handleSvgDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as Element | null;
    const layerGroup = target?.closest('[data-layer-id]');
    const layerId = layerGroup?.getAttribute('data-layer-id');
    if (!layerId) return;
    const layer = spec.layers.find((l) => l.id === layerId);
    if (layer && (layer.type === 'caption' || layer.type === 'stamp')) {
      onSelectLayer(layerId);
      setInlineEditId(layerId);
    }
  };

  const startScaleGesture = (event: PointerEvent<SVGCircleElement>) => {
    if (!selectedLayer || !selectedBox) return;
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    event.stopPropagation();
    onSnapshotHistory();
    const pt = {
      x: ((event.clientX - rect.left) / rect.width) * 512,
      y: ((event.clientY - rect.top) / rect.height) * 512,
    };
    const startDist = Math.max(12, Math.hypot(pt.x - selectedBox.x, pt.y - selectedBox.y));
    gestureRef.current = {
      mode: 'scale',
      layerId: selectedLayer.id,
      centerX: selectedBox.x,
      centerY: selectedBox.y,
      startDist,
      origScale: selectedLayer.scale ?? 1,
      rect,
    };
    artboardRef.current?.setPointerCapture(event.pointerId);
  };

  const startRotateGesture = (event: PointerEvent<SVGCircleElement>) => {
    if (!selectedLayer || !selectedBox) return;
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    event.stopPropagation();
    onSnapshotHistory();
    const pt = {
      x: ((event.clientX - rect.left) / rect.width) * 512,
      y: ((event.clientY - rect.top) / rect.height) * 512,
    };
    const startAngle = Math.atan2(pt.y - selectedBox.y, pt.x - selectedBox.x);
    gestureRef.current = {
      mode: 'rotate',
      layerId: selectedLayer.id,
      centerX: selectedBox.x,
      centerY: selectedBox.y,
      startAngle,
      origRotation: selectedLayer.rotation ?? 0,
      rect,
    };
    artboardRef.current?.setPointerCapture(event.pointerId);
  };

  const startGroupScaleGesture = (event: PointerEvent<SVGCircleElement>) => {
    if (!groupBounds || selectedLayers.length < 2) return;
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    event.stopPropagation();
    onSnapshotHistory();
    const pt = {
      x: ((event.clientX - rect.left) / rect.width) * 512,
      y: ((event.clientY - rect.top) / rect.height) * 512,
    };
    const startDist = Math.max(16, Math.hypot(pt.x - groupBounds.cx, pt.y - groupBounds.cy));
    gestureRef.current = {
      mode: 'scale-group',
      origins: captureGroupOrigins(),
      centerX: groupBounds.cx,
      centerY: groupBounds.cy,
      startDist,
      rect,
    };
    artboardRef.current?.setPointerCapture(event.pointerId);
  };

  const startGroupRotateGesture = (event: PointerEvent<SVGCircleElement>) => {
    if (!groupBounds || selectedLayers.length < 2) return;
    const rect = artboardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    event.stopPropagation();
    onSnapshotHistory();
    const pt = {
      x: ((event.clientX - rect.left) / rect.width) * 512,
      y: ((event.clientY - rect.top) / rect.height) * 512,
    };
    const startAngle = Math.atan2(pt.y - groupBounds.cy, pt.x - groupBounds.cx);
    gestureRef.current = {
      mode: 'rotate-group',
      origins: captureGroupOrigins(),
      centerX: groupBounds.cx,
      centerY: groupBounds.cy,
      startAngle,
      rect,
    };
    artboardRef.current?.setPointerCapture(event.pointerId);
  };

  const flushPointerMove = () => {
    rafIdRef.current = null;
    const g = gestureRef.current;
    const pointer = pendingPointerRef.current;
    if (!g || !pointer) return;
    pendingPointerRef.current = null;
    const { rect } = g;

    if (g.mode === 'move') {
      const dx = ((pointer.clientX - g.startClientX) / rect.width) * 512;
      const dy = ((pointer.clientY - g.startClientY) / rect.height) * 512;
      let nextX = Math.max(36, Math.min(476, g.origX + dx));
      let nextY = Math.max(36, Math.min(476, g.origY + dy));
      const snapX = Math.abs(nextX - 256) < 7;
      const snapY = Math.abs(nextY - 256) < 7;
      if (snapX) nextX = 256;
      if (snapY) nextY = 256;
      setSnapGuides((prev) =>
        prev.x === snapX && prev.y === snapY ? prev : { x: snapX, y: snapY },
      );
      onUpdateLayerLive(g.layerId, { x: Math.round(nextX), y: Math.round(nextY) });
    } else if (g.mode === 'move-group') {
      const rawDx = ((pointer.clientX - g.startClientX) / rect.width) * 512;
      const rawDy = ((pointer.clientY - g.startClientY) / rect.height) * 512;
      if (!g.moved && Math.hypot(rawDx, rawDy) < 1.5) return;
      g.moved = true;
      if (!g.historySnapshotted) {
        g.historySnapshotted = true;
        onSnapshotHistory();
      }
      const clamped = clampGroupDelta(g.origins, rawDx, rawDy, {
        groupCenterX: g.groupCenterX,
        groupCenterY: g.groupCenterY,
        snapThreshold: 7,
      });
      setSnapGuides((prev) =>
        prev.x === clamped.snapX && prev.y === clamped.snapY
          ? prev
          : { x: clamped.snapX, y: clamped.snapY },
      );
      const patches: Record<string, Record<string, unknown>> = {};
      for (const origin of g.origins) {
        patches[origin.id] = {
          x: Math.round(origin.x + clamped.dx),
          y: Math.round(origin.y + clamped.dy),
        };
      }
      onUpdateLayersLive(patches);
    } else if (g.mode === 'scale') {
      const ptX = ((pointer.clientX - rect.left) / rect.width) * 512;
      const ptY = ((pointer.clientY - rect.top) / rect.height) * 512;
      const dist = Math.max(10, Math.hypot(ptX - g.centerX, ptY - g.centerY));
      const ratio = dist / g.startDist;
      const nextScale = Math.max(0.4, Math.min(2.2, Number((g.origScale * ratio).toFixed(2))));
      onUpdateLayerLive(g.layerId, { scale: nextScale });
    } else if (g.mode === 'scale-group') {
      const ptX = ((pointer.clientX - rect.left) / rect.width) * 512;
      const ptY = ((pointer.clientY - rect.top) / rect.height) * 512;
      const dist = Math.max(12, Math.hypot(ptX - g.centerX, ptY - g.centerY));
      const ratio = dist / g.startDist;
      onUpdateLayersLive(computeGroupScalePatches(g.origins, g.centerX, g.centerY, ratio));
    } else if (g.mode === 'rotate') {
      const ptX = ((pointer.clientX - rect.left) / rect.width) * 512;
      const ptY = ((pointer.clientY - rect.top) / rect.height) * 512;
      const curAngle = Math.atan2(ptY - g.centerY, ptX - g.centerX);
      const deltaDeg = ((curAngle - g.startAngle) * 180) / Math.PI;
      let nextRot = Math.round(g.origRotation + deltaDeg);
      while (nextRot > 180) nextRot -= 360;
      while (nextRot < -180) nextRot += 360;
      if (Math.abs(nextRot) <= 5) nextRot = 0;
      onUpdateLayerLive(g.layerId, { rotation: nextRot });
    } else if (g.mode === 'rotate-group') {
      const ptX = ((pointer.clientX - rect.left) / rect.width) * 512;
      const ptY = ((pointer.clientY - rect.top) / rect.height) * 512;
      const curAngle = Math.atan2(ptY - g.centerY, ptX - g.centerX);
      const deltaDeg = ((curAngle - g.startAngle) * 180) / Math.PI;
      onUpdateLayersLive(computeGroupRotatePatches(g.origins, g.centerX, g.centerY, deltaDeg));
    } else if (g.mode === 'marquee') {
      const curX = Math.max(0, Math.min(512, ((pointer.clientX - rect.left) / rect.width) * 512));
      const curY = Math.max(0, Math.min(512, ((pointer.clientY - rect.top) / rect.height) * 512));
      if (!g.moved && Math.hypot(curX - g.startSvgX, curY - g.startSvgY) < 6) return;
      g.moved = true;
      const nextMarquee = { x1: g.startSvgX, y1: g.startSvgY, x2: curX, y2: curY };
      setMarqueeRect(nextMarquee);
      const hitIds = findLayersInMarquee(allLayerBoxes, nextMarquee);
      onSelectLayers(hitIds);
      onToggleTuner(false);
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!gestureRef.current) return;
    pendingPointerRef.current = { clientX: event.clientX, clientY: event.clientY };
    if (rafIdRef.current === null) {
      rafIdRef.current = window.requestAnimationFrame(flushPointerMove);
    }
  };

  const handlePointerUp = () => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (pendingPointerRef.current) {
      flushPointerMove();
    }
    const activeGesture = gestureRef.current;
    if (activeGesture) {
      if (activeGesture.mode === 'marquee' && !activeGesture.moved) {
        onSelectLayers([]);
        onToggleTuner(false);
        setInlineEditId(null);
      }
      gestureRef.current = null;
      setSnapGuides({ x: false, y: false });
      setMarqueeRect(null);
    }
  };

  const inlineLayer = inlineEditId
    ? spec.layers.find(
        (l): l is Extract<StickerLayer, { type: 'caption' | 'stamp' }> =>
          l.id === inlineEditId && (l.type === 'caption' || l.type === 'stamp'),
      )
    : null;

  return (
    <main
      className={`desk-stage mat-${mat} ${dragOver ? 'drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onSelectLayers([]);
          onToggleTuner(false);
          setInlineEditId(null);
        }
      }}
    >
      {/* Top Contextual Floating Selection Pill */}
      <div className="stage-top-area">
        {isGroupSelected && groupBounds ? (
          <div className="selection-pill selection-pill-group">
            <span className="selection-pill-label group-pill-badge">
              <Group size={13} aria-hidden="true" />
              <span>
                {allSelected
                  ? `All ${selectedLayers.length} stickers`
                  : `${selectedLayers.length} grouped`}
              </span>
            </span>
            <button
              type="button"
              className="sel-btn"
              onClick={() =>
                onTranslateLayers(
                  selectedLayerIds,
                  Math.round(256 - groupBounds.cx),
                  Math.round(256 - groupBounds.cy),
                )
              }
              title="Center grouped stickers on canvas"
            >
              <Crosshair size={13} />
              <span>Center</span>
            </button>
            {!allSelected && (
              <button
                type="button"
                className="sel-btn"
                onClick={onSelectAllLayers}
                title="Select all stickers on canvas (⌘A)"
              >
                <Group size={13} />
                <span>All</span>
              </button>
            )}
            <button
              type="button"
              className="sel-btn"
              disabled={spec.layers.length >= 16}
              onClick={() => onDuplicateLayers(selectedLayerIds)}
              title="Duplicate group (⌘D)"
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              className="sel-btn danger"
              onClick={() => onRemoveLayers(selectedLayerIds)}
              title="Delete selected stickers (Backspace)"
            >
              <Trash2 size={13} />
            </button>
            <button
              type="button"
              className="sel-btn"
              onClick={() => onSelectLayers([])}
              title="Deselect group (Esc)"
              aria-label="Clear group selection"
            >
              <X size={13} />
            </button>
          </div>
        ) : selectedLayer ? (
          <div className="selection-pill">
            <span className="selection-pill-label">{LAYER_TITLES[selectedLayer.type]}</span>
            <button
              type="button"
              className={`sel-btn ${tunerOpen ? 'active' : ''}`}
              onClick={() => onToggleTuner()}
            >
              <SlidersHorizontal size={13} />
              <span>Tune</span>
            </button>
            <button
              type="button"
              className="sel-btn"
              onClick={() => onShiftLayerOrder(selectedLayer.id, 'front')}
              title="Bring to front"
            >
              <ArrowUpToLine size={13} />
              <span>Front</span>
            </button>
            <button
              type="button"
              className="sel-btn"
              onClick={() => onShiftLayerOrder(selectedLayer.id, 'back')}
              title="Send to back"
            >
              <ArrowDownToLine size={13} />
              <span>Back</span>
            </button>
            <button
              type="button"
              className="sel-btn"
              onClick={() => onDuplicateLayer(selectedLayer.id)}
              title="Duplicate (⌘D)"
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              className="sel-btn danger"
              onClick={() => onRemoveLayer(selectedLayer.id)}
              title="Delete (Backspace)"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ) : spec.layers.length === 0 ? (
          <div className="helper-hint-pill" data-testid="empty-canvas-hint">
            <Sparkles size={14} color="#FF5C93" />
            <span>Blank canvas. Drop a memecoin, NFT or prop in to start a fresh meme!</span>
            {canUndo ? (
              <button
                type="button"
                className="mini-pill-btn"
                style={{ height: 22, padding: '0 8px' }}
                onClick={onUndo}
              >
                Undo
              </button>
            ) : null}
          </div>
        ) : fromRemix ? (
          <div className="helper-hint-pill remix-hint-pill">
            <Link2 size={14} color="#FF5C93" />
            <span>Remixing a shared meme — swap any coin or NFT to counter-meme!</span>
            <button
              type="button"
              className="mini-pill-btn"
              style={{ height: 22, padding: '0 8px' }}
              onClick={onDismissRemix}
            >
              Got it
            </button>
          </div>
        ) : (
          <div className="helper-hint-pill">
            <Sparkles size={14} color="#FF5C93" />
            <span>
              Drop Laser Eyes, Shades, or Tears onto any memecoin or NFT — drag &amp; tilt to meme!
            </span>
          </div>
        )}
      </div>

      {/* Interactive 512x512 Artboard */}
      <div className="interactive-stage-center">
        <div
          ref={artboardRef}
          className="artboard-square"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div
            className="artboard-svg-layer"
            onPointerDown={handleSvgPointerDown}
            onDoubleClick={handleSvgDoubleClick}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />

          {/* Interactive Selection Box, Center Snap Lines, Resize & Rotate Knobs */}
          <svg className="handles-overlay" viewBox="0 0 512 512">
            {snapGuides.x && (
              <line
                x1="256"
                y1="16"
                x2="256"
                y2="496"
                stroke="#FFD43B"
                strokeWidth="2"
                strokeDasharray="6 5"
              />
            )}
            {snapGuides.y && (
              <line
                x1="16"
                y1="256"
                x2="496"
                y2="256"
                stroke="#FFD43B"
                strokeWidth="2"
                strokeDasharray="6 5"
              />
            )}

            {selectedBox && (
              <g
                transform={`translate(${selectedBox.x} ${selectedBox.y}) rotate(${selectedBox.rotation})`}
              >
                {(() => {
                  const hw = (selectedBox.width * selectedBox.scale) / 2 + 8;
                  const hh = (selectedBox.height * selectedBox.scale) / 2 + 8;
                  return (
                    <>
                      <rect
                        x={-hw}
                        y={-hh}
                        width={hw * 2}
                        height={hh * 2}
                        rx="14"
                        fill="none"
                        stroke="#FFD43B"
                        strokeWidth="2.6"
                        strokeDasharray="7 5"
                      />
                      {/* Rotate stem + lollipop knob */}
                      <line
                        x1="0"
                        y1={-hh}
                        x2="0"
                        y2={-hh - 24}
                        stroke="#23202A"
                        strokeWidth="2.5"
                      />
                      <circle
                        cx="0"
                        cy={-hh - 28}
                        r="10"
                        fill="#FF5C93"
                        stroke="#23202A"
                        strokeWidth="2.5"
                        className="handle-rotate"
                        onPointerDown={startRotateGesture}
                      />
                      {/* Generous invisible touch hit area for rotate knob */}
                      <circle
                        cx="0"
                        cy={-hh - 28}
                        r="24"
                        fill="transparent"
                        className="handle-rotate"
                        onPointerDown={startRotateGesture}
                      />
                      {/* Scale corner knob */}
                      <circle
                        cx={hw}
                        cy={hh}
                        r="10.5"
                        fill="#FFD43B"
                        stroke="#23202A"
                        strokeWidth="2.5"
                        className="handle-knob"
                        onPointerDown={startScaleGesture}
                      />
                      {/* Generous invisible touch hit area for scale knob */}
                      <circle
                        cx={hw}
                        cy={hh}
                        r="24"
                        fill="transparent"
                        className="handle-knob"
                        onPointerDown={startScaleGesture}
                      />
                    </>
                  );
                })()}
              </g>
            )}

            {/* Multi-Layer Group Bounding Box + Unified Move / Scale / Rotate Controls */}
            {groupBounds && (
              <g>
                {selectedBoxes.map((box) => {
                  const hw = (box.width * box.scale) / 2 + 4;
                  const hh = (box.height * box.scale) / 2 + 4;
                  return (
                    <g
                      key={box.id}
                      transform={`translate(${box.x} ${box.y}) rotate(${box.rotation})`}
                    >
                      <rect
                        x={-hw}
                        y={-hh}
                        width={hw * 2}
                        height={hh * 2}
                        rx="10"
                        fill="none"
                        stroke="rgba(255, 212, 59, 0.55)"
                        strokeWidth="1.6"
                        strokeDasharray="4 4"
                      />
                    </g>
                  );
                })}
                <rect
                  x={groupBounds.minX}
                  y={groupBounds.minY}
                  width={groupBounds.width}
                  height={groupBounds.height}
                  rx="18"
                  fill="rgba(255, 212, 59, 0.08)"
                  stroke="#FFD43B"
                  strokeWidth="3"
                  strokeDasharray="8 5"
                  className="group-drag-area"
                  onPointerDown={handleGroupBoxPointerDown}
                />
                {/* Group Rotate Stem + Lollipop Knob */}
                <line
                  x1={groupBounds.cx}
                  y1={groupBounds.minY}
                  x2={groupBounds.cx}
                  y2={groupBounds.minY - 24}
                  stroke="#23202A"
                  strokeWidth="2.5"
                />
                <circle
                  cx={groupBounds.cx}
                  cy={groupBounds.minY - 28}
                  r="10.5"
                  fill="#FF5C93"
                  stroke="#23202A"
                  strokeWidth="2.5"
                  className="handle-rotate"
                  onPointerDown={startGroupRotateGesture}
                />
                <circle
                  cx={groupBounds.cx}
                  cy={groupBounds.minY - 28}
                  r="24"
                  fill="transparent"
                  className="handle-rotate"
                  onPointerDown={startGroupRotateGesture}
                />
                {/* Group Scale Corner Knob */}
                <circle
                  cx={groupBounds.maxX}
                  cy={groupBounds.maxY}
                  r="11"
                  fill="#FFD43B"
                  stroke="#23202A"
                  strokeWidth="2.5"
                  className="handle-knob"
                  onPointerDown={startGroupScaleGesture}
                />
                <circle
                  cx={groupBounds.maxX}
                  cy={groupBounds.maxY}
                  r="24"
                  fill="transparent"
                  className="handle-knob"
                  onPointerDown={startGroupScaleGesture}
                />
              </g>
            )}

            {/* Drag-to-Select Marquee Rectangle */}
            {marqueeRect && (
              <rect
                x={Math.min(marqueeRect.x1, marqueeRect.x2)}
                y={Math.min(marqueeRect.y1, marqueeRect.y2)}
                width={Math.abs(marqueeRect.x2 - marqueeRect.x1)}
                height={Math.abs(marqueeRect.y2 - marqueeRect.y1)}
                rx="10"
                fill="rgba(255, 212, 59, 0.16)"
                stroke="#FFD43B"
                strokeWidth="2.2"
                strokeDasharray="6 4"
              />
            )}
          </svg>

          {/* Sparkle celebration bursts */}
          {bursts.map((burst) => (
            <svg
              key={burst.id}
              className="sparkle-burst"
              style={{ left: `${burst.xPct}%`, top: `${burst.yPct}%` }}
              width="96"
              height="96"
              viewBox="-50 -50 100 100"
            >
              <path
                d="M 0 -42 L 7 -12 L 38 -6 L 10 8 L 18 38 L -2 18 L -32 32 L -16 4 L -40 -16 L -10 -14 Z"
                fill="#FFD43B"
                stroke="#23202A"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <circle cx="-32" cy="-26" r="6" fill="#FF5C93" stroke="#23202A" strokeWidth="2" />
              <circle cx="34" cy="24" r="5" fill="#4ADE80" stroke="#23202A" strokeWidth="2" />
              <circle cx="30" cy="-28" r="4.5" fill="#38BDF8" stroke="#23202A" strokeWidth="2" />
            </svg>
          ))}

          {/* Drop target glow */}
          {dragOver && (
            <div className="drop-target-ring">
              <div className="drop-target-label">Drop to stick right here! ✨</div>
            </div>
          )}

          {/* Inline Double-Click Text Editor */}
          {inlineLayer && (
            <div className="inline-edit-wrap" onClick={(e) => e.stopPropagation()}>
              <input
                type="text"
                className="play-input"
                style={{ width: 210 }}
                autoFocus
                value={inlineLayer.text}
                maxLength={inlineLayer.type === 'stamp' ? 24 : 60}
                onChange={(e) => onUpdateLayer(inlineLayer.id, { text: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') setInlineEditId(null);
                }}
              />
              <button
                type="button"
                className="toy-btn toy-btn-green toy-btn-sm"
                onClick={() => setInlineEditId(null)}
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Compact Power Tuner Popover */}
      {selectedLayer && tunerOpen && (
        <div className="tuner-popover" onClick={(e) => e.stopPropagation()}>
          <div className="tuner-head">
            <span>Tune {LAYER_TITLES[selectedLayer.type]}</span>
            <button
              type="button"
              className="mini-pill-btn"
              style={{ padding: '0 6px' }}
              onClick={() => onToggleTuner(false)}
              aria-label="Close tuner"
            >
              <X size={13} />
            </button>
          </div>
          <div className="tuner-body">
            {'sourceId' in selectedLayer && spec.sources.length > 0 && (
              <div className="field-group">
                <div className="field-label">
                  <span>Live CoinGecko Source</span>
                </div>
                <select
                  className="play-select"
                  value={selectedLayer.sourceId}
                  onChange={(e) => onUpdateLayer(selectedLayer.id, { sourceId: e.target.value })}
                >
                  {spec.sources.map((src) => (
                    <option key={src.sourceId} value={src.sourceId}>
                      {src.sourceId}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedLayer.type === 'asset-image' && (
              <>
                <div className="field-group">
                  <div className="field-label">
                    <span>Custom Mascot Art</span>
                    {selectedLayer.customImageUrl && <span className="field-value">ACTIVE</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <label
                      className="toy-btn toy-btn-sunny toy-btn-sm"
                      style={{ flex: 1, cursor: 'pointer', justifyContent: 'center' }}
                    >
                      <Upload size={13} aria-hidden="true" />
                      <span>{selectedLayer.customImageUrl ? 'Swap Mascot' : 'Upload Mascot'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          void compressMascotFile(file)
                            .then((res) =>
                              onUpdateLayer(selectedLayer.id, { customImageUrl: res.dataUri }),
                            )
                            .catch(() => undefined);
                        }}
                      />
                    </label>
                    {selectedLayer.customImageUrl && (
                      <button
                        type="button"
                        className="toy-btn toy-btn-sm"
                        onClick={() =>
                          onUpdateLayer(selectedLayer.id, { customImageUrl: undefined })
                        }
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Sticker Mask</span>
                  </div>
                  <div className="segmented">
                    {(['circle', 'squircle', 'rounded', 'ring'] as const).map((mask) => (
                      <button
                        key={mask}
                        type="button"
                        className={`seg-btn ${selectedLayer.mask === mask ? 'active' : ''}`}
                        onClick={() => onUpdateLayer(selectedLayer.id, { mask })}
                      >
                        {mask}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Base Size</span>
                    <span className="field-value">{selectedLayer.size}px</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={48}
                    max={180}
                    value={selectedLayer.size}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, { size: Number(e.target.value) })
                    }
                  />
                </div>
              </>
            )}

            {selectedLayer.type === 'price' && (
              <>
                <div className="field-group">
                  <div className="field-label">
                    <span>Display Mode</span>
                  </div>
                  <div className="segmented">
                    {(['usd', 'mcap', 'native'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`seg-btn ${selectedLayer.currencyMode === mode ? 'active' : ''}`}
                        onClick={() => onUpdateLayer(selectedLayer.id, { currencyMode: mode })}
                      >
                        {mode === 'usd' ? 'Price' : mode === 'mcap' ? 'MCAP' : 'Native'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Bubble Size</span>
                  </div>
                  <div className="segmented">
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        className={`seg-btn ${selectedLayer.size === sz ? 'active' : ''}`}
                        onClick={() => onUpdateLayer(selectedLayer.id, { size: sz })}
                      >
                        {sz.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Mini Label</span>
                  </div>
                  <input
                    type="text"
                    className="play-input"
                    placeholder="e.g. FLOOR, BTC SPOT"
                    value={selectedLayer.label ?? ''}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, {
                        label: e.target.value ? e.target.value : undefined,
                      })
                    }
                  />
                </div>
                <label className="toggle-row">
                  <span>Dim Cents</span>
                  <input
                    type="checkbox"
                    checked={selectedLayer.splitDecimals}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, { splitDecimals: e.target.checked })
                    }
                  />
                </label>
              </>
            )}

            {selectedLayer.type === 'delta' && (
              <>
                <div className="field-group">
                  <div className="field-label">
                    <span>Timeframe</span>
                  </div>
                  <div className="segmented">
                    {(['24h', '7d'] as const).map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        className={`seg-btn ${selectedLayer.timeframe === tf ? 'active' : ''}`}
                        onClick={() => onUpdateLayer(selectedLayer.id, { timeframe: tf })}
                      >
                        {tf.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Style</span>
                  </div>
                  <div className="segmented">
                    {(['pill', 'inline'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`seg-btn ${selectedLayer.style === st ? 'active' : ''}`}
                        onClick={() => onUpdateLayer(selectedLayer.id, { style: st })}
                      >
                        {st === 'pill' ? 'Chunky Pill' : 'Floating Text'}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {selectedLayer.type === 'sparkline' && (
              <>
                <label className="toggle-row">
                  <span>Gradient Glow Fill</span>
                  <input
                    type="checkbox"
                    checked={selectedLayer.fillArea}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, { fillArea: e.target.checked })
                    }
                  />
                </label>
                <label className="toggle-row">
                  <span>Highlight End Dot</span>
                  <input
                    type="checkbox"
                    checked={selectedLayer.showDot}
                    onChange={(e) => onUpdateLayer(selectedLayer.id, { showDot: e.target.checked })}
                  />
                </label>
              </>
            )}

            {selectedLayer.type === 'stats' && (
              <div className="field-group">
                <div className="field-label">
                  <span>Metrics (1–3)</span>
                </div>
                <div className="chip-grid">
                  {ALL_METRICS.map((m) => {
                    const active = selectedLayer.metrics.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className={`metric-chip ${active ? 'active' : ''}`}
                        onClick={() => {
                          if (active && selectedLayer.metrics.length <= 1) return;
                          const next = active
                            ? selectedLayer.metrics.filter((x) => x !== m.id)
                            : [...selectedLayer.metrics.slice(0, 2), m.id];
                          onUpdateLayer(selectedLayer.id, { metrics: next });
                        }}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedLayer.type === 'mcap-milestone' && (
              <>
                <div className="field-group">
                  <div className="field-label">
                    <span>Bar Style</span>
                  </div>
                  <div className="segmented">
                    {(['bar', 'badge'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`seg-btn ${selectedLayer.style === st ? 'active' : ''}`}
                        onClick={() => onUpdateLayer(selectedLayer.id, { style: st })}
                      >
                        {st === 'bar' ? 'Progress Bar' : 'Compact Pill'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>MCAP Target Goal</span>
                  </div>
                  <div className="chip-grid">
                    {MCAP_GOAL_PRESETS.map((preset) => {
                      const active = selectedLayer.customTargetUsd === preset.usd;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          className={`metric-chip ${active ? 'active' : ''}`}
                          onClick={() =>
                            onUpdateLayer(selectedLayer.id, { customTargetUsd: preset.usd })
                          }
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {selectedLayer.type === 'caption' && (
              <>
                <div className="field-group">
                  <div className="field-label">
                    <span>Text</span>
                  </div>
                  <input
                    type="text"
                    className="play-input"
                    value={selectedLayer.text}
                    maxLength={60}
                    onChange={(e) => onUpdateLayer(selectedLayer.id, { text: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Lettering Style</span>
                  </div>
                  <div className="segmented">
                    {(['bubbly', 'display', 'mono'] as const).map((font) => (
                      <button
                        key={font}
                        type="button"
                        className={`seg-btn ${selectedLayer.font === font ? 'active' : ''}`}
                        onClick={() => onUpdateLayer(selectedLayer.id, { font })}
                      >
                        {font}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Color</span>
                  </div>
                  <div className="color-dot-row">
                    {TEXT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`swatch-dot ${selectedLayer.color === hex ? 'active' : ''}`}
                        style={{ background: hex }}
                        onClick={() => onUpdateLayer(selectedLayer.id, { color: hex })}
                        aria-label={`Color ${hex}`}
                      />
                    ))}
                  </div>
                </div>
                <label className="toggle-row">
                  <span>Pill Ribbon Backdrop</span>
                  <input
                    type="checkbox"
                    checked={selectedLayer.pill}
                    onChange={(e) => onUpdateLayer(selectedLayer.id, { pill: e.target.checked })}
                  />
                </label>
              </>
            )}

            {selectedLayer.type === 'stamp' && (
              <>
                <div className="field-group">
                  <div className="field-label">
                    <span>Stamp Text</span>
                  </div>
                  <input
                    type="text"
                    className="play-input"
                    value={selectedLayer.text}
                    maxLength={24}
                    onChange={(e) => onUpdateLayer(selectedLayer.id, { text: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Color Tone</span>
                  </div>
                  <div className="chip-grid">
                    {(['emerald', 'berry', 'amber', 'sky', 'violet', 'coral', 'ink'] as const).map(
                      (tone) => (
                        <button
                          key={tone}
                          type="button"
                          className={`metric-chip ${selectedLayer.tone === tone ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selectedLayer.id, { tone })}
                        >
                          {tone}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              </>
            )}

            {selectedLayer.type === 'doodle' && (
              <>
                <div className="field-group">
                  <div className="field-label">
                    <span>Swap Charm</span>
                  </div>
                  <div className="chip-grid">
                    {DOODLE_CATALOG.map((d) => (
                      <button
                        key={d.kind}
                        type="button"
                        className={`metric-chip ${selectedLayer.kind === d.kind ? 'active' : ''}`}
                        onClick={() => onUpdateLayer(selectedLayer.id, { kind: d.kind })}
                      >
                        {d.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Tint Color</span>
                  </div>
                  <div className="color-dot-row">
                    {TEXT_SWATCHES.slice(0, 6).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`swatch-dot ${selectedLayer.color === hex ? 'active' : ''}`}
                        style={{ background: hex }}
                        onClick={() => onUpdateLayer(selectedLayer.id, { color: hex })}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="field-group">
              <div className="field-label">
                <span>Tilt Angle</span>
                <span className="field-value">{Math.round(selectedLayer.rotation ?? 0)}°</span>
              </div>
              <input
                type="range"
                className="range-slider"
                min={-45}
                max={45}
                value={Math.max(-45, Math.min(45, Math.round(selectedLayer.rotation ?? 0)))}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, { rotation: Number(e.target.value) })
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* Playful Bottom Dock */}
      <div className="bottom-dock" role="region" aria-label="Sticker controls" tabIndex={0}>
        <button
          type="button"
          className="toy-btn toy-btn-icon toy-btn-sm"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (⌘Z)"
          aria-label="Undo"
        >
          <Undo2 size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="toy-btn toy-btn-icon toy-btn-sm"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (⇧⌘Z)"
          aria-label="Redo"
        >
          <Redo2 size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="toy-btn toy-btn-icon toy-btn-sm"
          onClick={onRefresh}
          title="Sync live CoinGecko prices"
          aria-label="Sync live CoinGecko prices"
        >
          <RefreshCw size={13} className={loadingSources ? 'spin' : ''} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`finish-pill-btn group-select-btn ${allSelected ? 'active' : ''}`}
          onClick={onToggleSelectAllLayers}
          disabled={visibleLayers.length === 0}
          title={allSelected ? 'Deselect group (Esc)' : 'Select all stickers as a group (⌘A)'}
          aria-label={allSelected ? 'Deselect all stickers' : 'Select all stickers as a group'}
          aria-pressed={allSelected}
        >
          <Group size={13} style={{ verticalAlign: '-2px', marginRight: 3 }} aria-hidden="true" />
          <span>{allSelected ? `All (${visibleLayers.length})` : 'Select All'}</span>
        </button>

        <div className="dock-divider" />

        {/* Mat Color Dots */}
        <div className="mat-dots" role="group" aria-label="Desk mat color">
          {MAT_DOTS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mat-dot ${mat === m.id ? 'active' : ''}`}
              style={{ background: m.style }}
              onClick={() => onChangeMat(m.id)}
              title={`Mat: ${m.label}`}
              aria-label={`Mat: ${m.label}`}
            />
          ))}
        </div>

        <div className="dock-divider" />

        {/* Material Finishes */}
        <div className="finish-pills" role="group" aria-label="Sticker finish">
          {FINISH_PILLS.map((fin) => (
            <button
              key={fin.id}
              type="button"
              className={`finish-pill-btn ${spec.shell.finish === fin.id ? 'active' : ''}`}
              onClick={() => onSelectFinish(fin.id)}
            >
              {fin.label}
            </button>
          ))}
        </div>

        <div className="dock-divider" />

        <button
          type="button"
          className={`finish-pill-btn ${activeAnimation !== 'none' ? 'active' : ''}`}
          onClick={() => {
            const ids = ANIMATION_PRESETS.map((p) => p.id);
            const next = ids[(ids.indexOf(activeAnimation) + 1) % ids.length] ?? 'none';
            onSelectAnimation(next);
          }}
          title="Cycle animated GIF motion preset"
        >
          <Film size={13} style={{ verticalAlign: '-2px', marginRight: 3 }} />
          {ANIMATION_PRESETS.find((p) => p.id === activeAnimation)?.label ?? 'Still'}
        </button>

        <button
          type="button"
          className={`finish-pill-btn ${showGuides ? 'active' : ''}`}
          onClick={onToggleGuides}
          title="Toggle 512px cutline guides"
          aria-label="Toggle 512px cutline guides"
        >
          <Scissors size={13} style={{ verticalAlign: '-2px' }} />
        </button>

        <button
          type="button"
          className="finish-pill-btn"
          onClick={onCopyRemixUrl}
          title="Copy shareable Remix URL"
          aria-label="Copy shareable Remix URL"
        >
          <Link2 size={13} style={{ verticalAlign: '-2px' }} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="finish-pill-btn"
          onClick={onClearCanvas}
          title="Start fresh blank sticker"
          aria-label="Clear canvas"
        >
          <Eraser size={13} style={{ verticalAlign: '-2px' }} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="toy-btn toy-btn-sunny toy-btn-sm"
          onClick={onCopyPng}
          title="Copy 512x512 PNG to paste in X / Discord / Telegram"
        >
          <ClipboardCopy size={13} />
          <span>Copy PNG</span>
        </button>

        <button type="button" className="toy-btn toy-btn-berry toy-btn-sm" onClick={onSaveToPack}>
          <PackagePlus size={14} />
          <span>Stick to Pack</span>
        </button>
      </div>
    </main>
  );
}
