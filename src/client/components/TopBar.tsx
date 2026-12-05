import { memo, useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ClipboardCopy,
  Code2,
  Dices,
  Download,
  Film,
  Link2,
  PackagePlus,
  Send,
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
  onOpenBots: (tab?: 'telegram' | 'discord' | 'test') => void;
  onOpenApi: () => void;
  onExport: (format: ExportFormat) => void;
  onCopyPng: () => void;
  onCopyRemixUrl: () => void;
  onShareX: () => void;
  onAddToPack: () => void;
}

export const TopBar = memo(function TopBar({
  title,
  onTitleChange,
  health,
  packCount,
  crafterRank,
  exporting,
  onOpenSheet,
  onSurpriseMe,
  onOpenBots,
  onOpenApi,
  onExport,
  onCopyPng,
  onCopyRemixUrl,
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
          className="toy-btn toy-btn-sunny topbar-roll-btn"
          onClick={onSurpriseMe}
          title="Roll a fresh viral NFT meme sticker"
          aria-label="Roll a fresh viral NFT meme sticker"
        >
          <Dices size={15} aria-hidden="true" />
          <span className="hide-mobile-label">Meme Roll!</span>
        </button>

        <button
          type="button"
          className="toy-btn topbar-bots-btn"
          onClick={() => onOpenBots('telegram')}
          title="Telegram 1-click pack publisher & Discord slash bot"
          aria-label="Telegram and Discord Bots"
        >
          <Bot size={15} aria-hidden="true" />
          <span className="hide-mobile-label">Bots</span>
        </button>

        <button
          type="button"
          className="toy-btn topbar-api-btn"
          onClick={onOpenApi}
          aria-label="API and Embed code"
        >
          <Code2 size={15} aria-hidden="true" />
          <span className="hide-mobile-label">API</span>
        </button>

        <div className="export-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="toy-btn toy-btn-green topbar-share-btn"
            disabled={exporting}
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Peel and Share sticker"
          >
            <Download size={15} aria-hidden="true" />
            <span>{exporting ? 'Peeling…' : 'Peel & Share'}</span>
            <ChevronDown size={14} aria-hidden="true" />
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
                    <div className="export-item-sub">Copies PNG + remix link draft</div>
                  </div>
                </div>
                <span className="export-item-tag">X</span>
              </button>

              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onCopyRemixUrl();
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Link2 size={16} />
                  <div>
                    <div className="export-item-title">Copy Remix Link</div>
                    <div className="export-item-sub">Friends swap in their NFT in 1 click</div>
                  </div>
                </div>
                <span className="export-item-tag">URL</span>
              </button>

              <div className="export-divider" />

              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onExport('gif');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Film size={16} />
                  <div>
                    <div className="export-item-title">Animated Sticker GIF</div>
                    <div className="export-item-sub">Transparent looping GIF for X / Discord</div>
                  </div>
                </div>
                <span className="export-item-tag">GIF</span>
              </button>

              <button
                type="button"
                className="export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onExport('awebp');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={16} />
                  <div>
                    <div className="export-item-title">Animated WebP Sticker</div>
                    <div className="export-item-sub">Looping transparent WebP for chat</div>
                  </div>
                </div>
                <span className="export-item-tag">AWEBP</span>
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
                  onOpenBots('telegram');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Send size={16} />
                  <div>
                    <div className="export-item-title">Push Pack to Telegram</div>
                    <div className="export-item-sub">Publish live t.me/addstickers link</div>
                  </div>
                </div>
                <span className="export-item-tag">TG</span>
              </button>

              <button
                type="button"
                className="export-item mobile-only-export-item"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenApi();
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Code2 size={16} aria-hidden="true" />
                  <div>
                    <div className="export-item-title">API &amp; Live Embed Code</div>
                    <div className="export-item-sub">Quick URL, cURL &amp; TypeScript SDK</div>
                  </div>
                </div>
                <span className="export-item-tag">API</span>
              </button>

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
});
