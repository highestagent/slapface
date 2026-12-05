import { useMemo, useState, type MouseEvent } from 'react';
import { Minus, Move3d, Plus, Redo2, RefreshCw, Scissors, Undo2 } from 'lucide-react';
import {
  renderStickerSvg,
  type ResolvedSourceMap,
  type StickerFinish,
  type StickerSpec,
} from '../../shared/sticker';
import { IMAGE_PROXY_PREFIX } from '../lib/api';
import type { CanvasBackdrop } from '../state/useStudioStore';

interface CanvasStageProps {
  spec: StickerSpec;
  resolvedSources: ResolvedSourceMap;
  backdrop: CanvasBackdrop;
  showGuides: boolean;
  tiltEnabled: boolean;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  loadingSources: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onRefresh: () => void;
  onToggleGuides: () => void;
  onToggleTilt: () => void;
  onChangeBackdrop: (backdrop: CanvasBackdrop) => void;
  onChangeZoom: (zoom: number) => void;
  onSelectFinish: (finish: StickerFinish) => void;
}

const FINISH_OPTIONS: Array<{ id: StickerFinish; label: string; dot: string }> = [
  { id: 'vinyl', label: 'Vinyl', dot: '#FFFFFF' },
  {
    id: 'gloss',
    label: 'Gloss',
    dot: 'linear-gradient(135deg, #ffffff 0%, #dbeafe 50%, #94a3b8 100%)',
  },
  {
    id: 'holo',
    label: 'Holo',
    dot: 'linear-gradient(135deg, #a7f3d0 0%, #93c5fd 50%, #fbcfe8 100%)',
  },
  { id: 'matte', label: 'Matte', dot: '#ECE8DF' },
  { id: 'outline', label: 'Outline', dot: '#111418' },
];

const BACKDROPS: Array<{ id: CanvasBackdrop; label: string }> = [
  { id: 'paper', label: 'Paper' },
  { id: 'alpha', label: 'Alpha' },
  { id: 'discord', label: 'Discord' },
  { id: 'telegram', label: 'Telegram' },
];

export function CanvasStage({
  spec,
  resolvedSources,
  backdrop,
  showGuides,
  tiltEnabled,
  zoom,
  canUndo,
  canRedo,
  loadingSources,
  onUndo,
  onRedo,
  onRefresh,
  onToggleGuides,
  onToggleTilt,
  onChangeBackdrop,
  onChangeZoom,
  onSelectFinish,
}: CanvasStageProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const svgMarkup = useMemo(
    () =>
      renderStickerSvg(spec, resolvedSources, {
        size: 460,
        includeGuides: showGuides,
        imageProxyPrefix: IMAGE_PROXY_PREFIX,
      }),
    [resolvedSources, showGuides, spec],
  );

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (!tiltEnabled) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 11, ry: nx * 11 });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const scaleFactor = zoom / 100;

  return (
    <main className={`canvas-stage backdrop-${backdrop}`}>
      {/* Top Floating Micro-Bar */}
      <div className="floating-bar">
        <button
          type="button"
          className="bar-btn"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (⌘Z)"
        >
          <Undo2 size={14} />
        </button>
        <button
          type="button"
          className="bar-btn"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (⇧⌘Z)"
        >
          <Redo2 size={14} />
        </button>

        <div className="bar-divider" />

        <button
          type="button"
          className="bar-btn"
          onClick={onRefresh}
          title="Refresh live CoinGecko data"
        >
          <RefreshCw size={13} className={loadingSources ? 'spin' : ''} />
          <span>Sync</span>
        </button>

        <button
          type="button"
          className={`bar-btn ${showGuides ? 'active' : ''}`}
          onClick={onToggleGuides}
          title="Toggle 512×512 Safe Area & Die-Cut Bleed guides"
        >
          <Scissors size={13} />
          <span>Cutline</span>
        </button>

        <button
          type="button"
          className={`bar-btn ${tiltEnabled ? 'active' : ''}`}
          onClick={onToggleTilt}
          title="Toggle subtle 3D tilt preview"
        >
          <Move3d size={13} />
          <span>Tilt</span>
        </button>

        <div className="bar-divider" />

        {BACKDROPS.map((bg) => (
          <button
            key={bg.id}
            type="button"
            className={`bar-btn ${backdrop === bg.id ? 'active' : ''}`}
            onClick={() => onChangeBackdrop(bg.id)}
          >
            {bg.label}
          </button>
        ))}

        <div className="bar-divider" />

        <button
          type="button"
          className="bar-btn"
          onClick={() => onChangeZoom(Math.max(70, zoom - 15))}
          aria-label="Zoom out"
        >
          <Minus size={13} />
        </button>
        <span className="field-value" style={{ minWidth: 36, textAlign: 'center' }}>
          {zoom}%
        </span>
        <button
          type="button"
          className="bar-btn"
          onClick={() => onChangeZoom(Math.min(130, zoom + 15))}
          aria-label="Zoom in"
        >
          <Plus size={13} />
        </button>
      </div>

      {/* Tactile Artboard */}
      <div className="artboard-wrap" onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>
        <div
          className="sticker-frame"
          style={{
            transform: `scale(${scaleFactor}) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
          }}
        >
          <div className="sticker-svg-host" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
        </div>
      </div>

      {/* Bottom Live Finish Strip */}
      <div className="finish-strip" role="group" aria-label="Sticker finish presets">
        {FINISH_OPTIONS.map((fin) => (
          <button
            key={fin.id}
            type="button"
            className={`finish-chip ${spec.shell.finish === fin.id ? 'active' : ''}`}
            onClick={() => onSelectFinish(fin.id)}
          >
            <span className="finish-dot" style={{ background: fin.dot }} />
            <span>{fin.label}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
