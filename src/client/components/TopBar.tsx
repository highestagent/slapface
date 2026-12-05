import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ClipboardCopy,
  Code2,
  Dices,
  Download,
  PackagePlus,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { ExportFormat } from '../../shared/sticker';
import type { ApiHealthResponse } from '../lib/api';

interface TopBarProps {
  title: string;
  onTitleChange: (title: string) => void;
  health: ApiHealthResponse | null;
  packCount: number;
  crafterRank: { level: number; label: string; progressPct: number };
  exporting: boolean;
  onOpenSheet: () => void;
  onSurpriseMe: () => void;
  onOpenApi: () => void;
  onExport: (format: ExportFormat) => void;
  onCopyPng: () => void;
  onShareX: () => void;
  onAddToPack: () => void;
}

export function TopBar({
  title,
  onTitleChange,
  health,
  packCount,
  crafterRank,
  exporting,
  onOpenSheet,
  onSurpriseMe,
  onOpenApi,
  onExport,
  onCopyPng,
  onShareX,
  onAddToPack,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  const modeLabel = health ? `${health.coingecko.mode.toUpperCase()} LIVE` : 'SYNCING';

  return (
    <header className="play-topbar">
      <div className="play-topbar-left">
        <div className="sticker-brand">
          <div className="sticker-brand-badge" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9.5" fill="#4ADE80" stroke="#23202A" strokeWidth="2.2" />
              <circle cx="9" cy="10.5" r="1.7" fill="#23202A" />
              <circle cx="15" cy="10.5" r="1.7" fill="#23202A" />
              <circle cx="6.8" cy="13" r="1.5" fill="#FF8FAB" />
              <circle cx="17.2" cy="13" r="1.5" fill="#FF8FAB" />
              <path
                d="M9.5 14.5 Q12 17.2 14.5 14.5"
                stroke="#23202A"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <span className="sticker-brand-text">GeckoStamp</span>
        </div>

        <input
          type="text"
          className="play-title-input"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          aria-label="Sticker title"
          maxLength={80}
        />

        <span className="live-chip" title="Live CoinGecko backend connection">
          <span className="live-dot" />
          {modeLabel}
        </span>
      </div>

      {/* Gamified Crafter Progress & Pack Sheet Pill */}
      <button
        type="button"
        className="xp-pill"
        onClick={onOpenSheet}
        title="Open your NFT Meme Sticker Sheet"
      >
        <Sparkles size={15} color="#FF5C93" />
        <span className="xp-rank">
          Lv.{crafterRank.level} {crafterRank.label}
        </span>
        <div className="xp-bar-track" aria-hidden="true">
          <div className="xp-bar-fill" style={{ width: `${crafterRank.progressPct}%` }} />
        </div>
        <span className="xp-count-badge">Pack {packCount}</span>
      </button>

      <div className="play-topbar-right">
        <button
          type="button"
          className="toy-btn toy-btn-sunny"
          onClick={onSurpriseMe}
          title="Roll a fresh viral NFT meme sticker"
        >
          <Dices size={15} />
          <span>Meme Roll!</span>
        </button>

        <button type="button" className="toy-btn" onClick={onOpenApi}>
          <Code2 size={15} />
          <span>API</span>
        </button>

        <div className="export-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="toy-btn toy-btn-green"
            disabled={exporting}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Download size={15} />
            <span>{exporting ? 'Peeling…' : 'Peel & Share'}</span>
            <ChevronDown size={14} />
          </button>

          {menuOpen && (
            <div className="export-popover" role="menu">
              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onCopyPng();
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ClipboardCopy size={16} />
                  <div>
                    <div className="export-item-title">Copy 512px PNG</div>
                    <div className="export-item-sub">Paste right into X, Discord, TG</div>
                  </div>
                </div>
                <span className="export-item-tag">COPY</span>
              </button>

              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onShareX();
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Share2 size={16} />
                  <div>
                    <div className="export-item-title">Post Meme on X</div>
                    <div className="export-item-sub">Copies PNG + opens share draft</div>
                  </div>
                </div>
                <span className="export-item-tag">X</span>
              </button>

              <div className="export-divider" />

              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onExport('webp');
                }}
              >
                <div>
                  <div className="export-item-title">Telegram / WhatsApp WebP</div>
                  <div className="export-item-sub">512×512 transparent die-cut</div>
                </div>
                <span className="export-item-tag">WEBP</span>
              </button>

              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onExport('png');
                }}
              >
                <div>
                  <div className="export-item-title">Discord / Shareable PNG</div>
                  <div className="export-item-sub">512×512 crisp transparent</div>
                </div>
                <span className="export-item-tag">PNG</span>
              </button>

              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onExport('svg');
                }}
              >
                <div>
                  <div className="export-item-title">Scalable Vector SVG</div>
                  <div className="export-item-sub">Self-contained portable vector</div>
                </div>
                <span className="export-item-tag">SVG</span>
              </button>

              <div className="export-divider" />

              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onAddToPack();
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <PackagePlus size={16} />
                  <div>
                    <div className="export-item-title">Stick onto Meme Sheet</div>
                    <div className="export-item-sub">Collect &amp; export ZIP pack</div>
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
