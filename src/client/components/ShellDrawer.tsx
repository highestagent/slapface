import {
  STICKER_PALETTES,
  type PaletteId,
  type ShellConfig,
  type StickerFinish,
  type StickerShape,
} from '../../shared/sticker';

interface ShellDrawerProps {
  shell: ShellConfig;
  onChange: (patch: Partial<ShellConfig>) => void;
}

const SHAPES: Array<{ id: StickerShape; label: string; icon: string }> = [
  {
    id: 'die-cut-card',
    label: 'Die-Cut Card',
    icon: 'M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z',
  },
  {
    id: 'squircle',
    label: 'Squircle',
    icon: 'M5 11c0-4 2-6 6-6h10c4 0 6 2 6 6v10c0 4-2 6-6 6H11c-4 0-6-2-6-6Z',
  },
  { id: 'circle-seal', label: 'Circle Seal', icon: 'M16 4a12 12 0 1 0 0 24 12 12 0 1 0 0-24Z' },
  {
    id: 'pill',
    label: 'Wide Pill',
    icon: 'M3 16a7 7 0 0 1 7-7h12a7 7 0 1 1 0 14H10a7 7 0 0 1-7-7Z',
  },
  {
    id: 'ticket-stub',
    label: 'Ticket Stub',
    icon: 'M5 7h22v6a3 3 0 0 0 0 6v6H5v-6a3 3 0 0 0 0-6Z',
  },
  {
    id: 'speech-bubble',
    label: 'Speech Bubble',
    icon: 'M5 7a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H12l-5 5v-5a3 3 0 0 1-2-3Z',
  },
];

const FINISHES: Array<{ id: StickerFinish; label: string }> = [
  { id: 'vinyl', label: 'Vinyl' },
  { id: 'gloss', label: 'Gloss' },
  { id: 'holo', label: 'Holo' },
  { id: 'matte', label: 'Matte' },
  { id: 'outline', label: 'Outline' },
];

export function ShellDrawer({ shell, onChange }: ShellDrawerProps) {
  const palettes = Object.values(STICKER_PALETTES);
  const activePalette = STICKER_PALETTES[shell.palette];

  return (
    <aside className="drawer-panel">
      <div className="drawer-header">
        <div>
          <div className="drawer-title">Die-Cut Shell &amp; Finish</div>
          <div className="drawer-subtitle">Geometry, contour &amp; paper stock</div>
        </div>
      </div>

      <div className="drawer-scroll">
        <div>
          <div className="section-label">
            <span>Die-Cut Geometry</span>
          </div>
          <div className="shape-grid">
            {SHAPES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`shape-btn ${shell.shape === item.id ? 'active' : ''}`}
                onClick={() => onChange({ shape: item.id })}
              >
                <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                  <path
                    d={item.icon}
                    fill="currentColor"
                    fillOpacity="0.12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="section-label">
            <span>Material Finish</span>
          </div>
          <div className="chip-grid">
            {FINISHES.map((fin) => (
              <button
                key={fin.id}
                type="button"
                className={`metric-chip ${shell.finish === fin.id ? 'active' : ''}`}
                onClick={() => onChange({ finish: fin.id })}
              >
                {fin.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>Die-Cut Contour Width</span>
            <span className="field-value">{shell.borderWidth}px</span>
          </div>
          <input
            type="range"
            className="range-slider"
            min={0}
            max={22}
            step={1}
            value={shell.borderWidth}
            onChange={(e) => onChange({ borderWidth: Number(e.target.value) })}
          />
        </div>

        <div>
          <div className="section-label">
            <span>Curated Palettes</span>
          </div>
          <div className="palette-grid">
            {palettes.map((pal) => (
              <button
                key={pal.id}
                type="button"
                className={`palette-btn ${shell.palette === pal.id ? 'active' : ''}`}
                onClick={() =>
                  onChange({
                    palette: pal.id as PaletteId,
                    backgroundOverride: undefined,
                    accentOverride: undefined,
                  })
                }
              >
                <span className="palette-swatch" style={{ background: pal.surface }}>
                  <span className="palette-swatch-dot" style={{ background: pal.accent }} />
                </span>
                <span>{pal.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <div className="section-label">
            <span>Custom Color Overrides</span>
            {(shell.backgroundOverride || shell.accentOverride) && (
              <button
                type="button"
                className="mini-pill-btn"
                onClick={() =>
                  onChange({ backgroundOverride: undefined, accentOverride: undefined })
                }
              >
                Reset
              </button>
            )}
          </div>
          <div className="color-row">
            <input
              type="color"
              className="color-input"
              value={shell.backgroundOverride ?? activePalette.surface}
              onChange={(e) => onChange({ backgroundOverride: e.target.value })}
              aria-label="Sticker surface color"
            />
            <span style={{ fontSize: 12, color: 'var(--ink-secondary)', flex: 1 }}>Surface</span>
            <input
              type="color"
              className="color-input"
              value={shell.accentOverride ?? activePalette.accent}
              onChange={(e) => onChange({ accentOverride: e.target.value })}
              aria-label="Sticker accent color"
            />
            <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>Accent</span>
          </div>
        </div>

        <label className="toggle-row">
          <span>CoinGecko Attribution Tag</span>
          <input
            type="checkbox"
            checked={shell.showAttribution}
            onChange={(e) => onChange({ showAttribution: e.target.checked })}
          />
        </label>
      </div>
    </aside>
  );
}
