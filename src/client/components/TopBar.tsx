import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Code2, Download, Layers, PackagePlus } from 'lucide-react';
import type { ExportFormat } from '../../shared/sticker';
import type { ApiHealthResponse } from '../lib/api';

interface TopBarProps {
  title: string;
  onTitleChange: (title: string) => void;
  health: ApiHealthResponse | null;
  packCount: number;
  exporting: boolean;
  onOpenPack: () => void;
  onOpenApi: () => void;
  onExport: (format: ExportFormat) => void;
  onAddToPack: () => void;
}

export function TopBar({
  title,
  onTitleChange,
  health,
  packCount,
  exporting,
  onOpenPack,
  onOpenApi,
  onExport,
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

  const modeLabel = health ? `${health.coingecko.mode.toUpperCase()} API` : 'CONNECTING';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="2" width="20" height="20" rx="6" stroke="#12B86A" strokeWidth="2.4" />
              <circle cx="12" cy="12" r="4.5" fill="#12B86A" />
              <circle cx="12" cy="12" r="1.8" fill="#FFFFFF" />
            </svg>
          </div>
          <span className="brand-name">GeckoStamp</span>
        </div>

        <input
          type="text"
          className="title-input"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          aria-label="Sticker title"
          maxLength={80}
        />

        <span className="status-pill" title="CoinGecko backend connection status">
          <span
            className={`status-dot ${health?.coingecko.connected === false ? 'offline' : ''}`}
          />
          {modeLabel}
        </span>
      </div>

      <div className="topbar-right">
        <button type="button" className="btn" onClick={onOpenPack}>
          <Layers size={14} />
          <span>Pack</span>
          {packCount > 0 && <span className="badge-count">{packCount}</span>}
        </button>

        <button type="button" className="btn" onClick={onOpenApi}>
          <Code2 size={14} />
          <span>API</span>
        </button>

        <div className="export-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={exporting}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Download size={14} />
            <span>{exporting ? 'Rendering…' : 'Export'}</span>
            <ChevronDown size={13} />
          </button>

          {menuOpen && (
            <div className="export-popover" role="menu">
              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onExport('webp');
                }}
              >
                <div>
                  <div className="export-item-title">Chat Sticker WebP</div>
                  <div className="export-item-sub">512×512 transparent · Telegram / WA</div>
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
                  <div className="export-item-title">Crisp Sticker PNG</div>
                  <div className="export-item-sub">512×512 transparent · Discord / Web</div>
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
                  <div className="export-item-title">Portable Vector SVG</div>
                  <div className="export-item-sub">Self-contained embedded assets</div>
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
                  <PackagePlus size={15} />
                  <div>
                    <div className="export-item-title">Save to Sticker Pack</div>
                    <div className="export-item-sub">Collect &amp; export ZIP bundle</div>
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
