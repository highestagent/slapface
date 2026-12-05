import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Trash2 } from 'lucide-react';
import type { DataSourceSpec, StatMetric, StickerLayer } from '../../shared/sticker';

interface InspectorPanelProps {
  layers: StickerLayer[];
  sources: DataSourceSpec[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Record<string, unknown>) => void;
  onRemoveLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
}

const LAYER_LABELS: Record<StickerLayer['type'], string> = {
  'asset-image': 'Asset Artwork',
  identity: 'Identity & Ticker',
  price: 'Live Price / Floor',
  delta: 'Delta Pill',
  sparkline: '7d Sparkline',
  stats: 'Metrics Grid',
  'trending-strip': 'Trending Strip',
  caption: 'Custom Caption',
  stamp: 'Graphic Stamp',
  doodle: 'Cute Charm',
};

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

export function InspectorPanel({
  layers,
  sources,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
  onRemoveLayer,
  onDuplicateLayer,
  onMoveLayer,
}: InspectorPanelProps) {
  const selected = layers.find((l) => l.id === selectedLayerId) ?? layers[0] ?? null;

  return (
    <aside className="inspector-panel">
      {/* Layers Stack */}
      <section className="layers-pane" aria-label="Sticker layers">
        <div className="drawer-header">
          <div>
            <div className="drawer-title">Layers</div>
            <div className="drawer-subtitle">Top-to-bottom stack order</div>
          </div>
          <span className="field-value">{layers.length}</span>
        </div>

        <div className="pane-scroll">
          {layers.map((layer, index) => {
            const isSelected = selected?.id === layer.id;
            const subtitle =
              layer.type === 'caption' || layer.type === 'stamp'
                ? layer.text
                : 'sourceId' in layer
                  ? layer.sourceId
                  : '';

            return (
              <div
                key={layer.id}
                className={`layer-row ${isSelected ? 'selected' : ''} ${!layer.visible ? 'hidden-layer' : ''}`}
                onClick={() => onSelectLayer(layer.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectLayer(layer.id);
                }}
              >
                <div className="layer-row-left">
                  <div>
                    <div className="layer-name">{LAYER_LABELS[layer.type]}</div>
                    <div className="layer-tag">{subtitle}</div>
                  </div>
                </div>

                <div className="layer-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="tiny-icon-btn"
                    title="Move up"
                    disabled={index === 0}
                    onClick={() => onMoveLayer(layer.id, 'up')}
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    className="tiny-icon-btn"
                    title="Move down"
                    disabled={index === layers.length - 1}
                    onClick={() => onMoveLayer(layer.id, 'down')}
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    className="tiny-icon-btn"
                    title={layer.visible ? 'Hide layer' : 'Show layer'}
                    onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                  >
                    {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                  </button>
                  <button
                    type="button"
                    className="tiny-icon-btn"
                    title="Duplicate layer"
                    onClick={() => onDuplicateLayer(layer.id)}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    className="tiny-icon-btn"
                    title="Delete layer"
                    disabled={layers.length <= 1}
                    onClick={() => onRemoveLayer(layer.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Selected Layer Inspector */}
      <section className="props-pane" aria-label="Layer properties">
        <div className="drawer-header">
          <div>
            <div className="drawer-title">
              {selected ? LAYER_LABELS[selected.type] : 'Inspector'}
            </div>
            <div className="drawer-subtitle">Fine-tune selected block</div>
          </div>
        </div>

        <div className="pane-scroll">
          {!selected ? (
            <div className="drawer-subtitle">Select a layer above to customize it.</div>
          ) : (
            <>
              {'sourceId' in selected && sources.length > 0 && (
                <div className="field-group">
                  <div className="field-label">
                    <span>Data Source</span>
                  </div>
                  <select
                    className="select-input"
                    value={selected.sourceId}
                    onChange={(e) => onUpdateLayer(selected.id, { sourceId: e.target.value })}
                  >
                    {sources.map((src) => (
                      <option key={src.sourceId} value={src.sourceId}>
                        {src.sourceId}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selected.type === 'asset-image' && (
                <>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Mask Shape</span>
                    </div>
                    <div className="segmented">
                      {(['circle', 'squircle', 'rounded', 'ring'] as const).map((mask) => (
                        <button
                          key={mask}
                          type="button"
                          className={`seg-btn ${selected.mask === mask ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { mask })}
                        >
                          {mask}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-group">
                    <div className="field-label">
                      <span>Image Variant</span>
                    </div>
                    <div className="segmented">
                      {(['logo', 'banner'] as const).map((variant) => (
                        <button
                          key={variant}
                          type="button"
                          className={`seg-btn ${selected.variant === variant ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { variant })}
                        >
                          {variant}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-group">
                    <div className="field-label">
                      <span>Size</span>
                      <span className="field-value">{selected.size}px</span>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={36}
                      max={140}
                      value={selected.size}
                      onChange={(e) => onUpdateLayer(selected.id, { size: Number(e.target.value) })}
                    />
                  </div>

                  <div className="field-group">
                    <div className="field-label">
                      <span>Tilt Rotation</span>
                      <span className="field-value">{selected.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={-25}
                      max={25}
                      value={selected.rotation}
                      onChange={(e) =>
                        onUpdateLayer(selected.id, { rotation: Number(e.target.value) })
                      }
                    />
                  </div>
                </>
              )}

              {selected.type === 'identity' && (
                <>
                  <label className="toggle-row">
                    <span>Show Ticker Pill</span>
                    <input
                      type="checkbox"
                      checked={selected.showSymbol}
                      onChange={(e) => onUpdateLayer(selected.id, { showSymbol: e.target.checked })}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Show Market Rank</span>
                    <input
                      type="checkbox"
                      checked={selected.showRank}
                      onChange={(e) => onUpdateLayer(selected.id, { showRank: e.target.checked })}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Show Chain / Type</span>
                    <input
                      type="checkbox"
                      checked={selected.showChain}
                      onChange={(e) => onUpdateLayer(selected.id, { showChain: e.target.checked })}
                    />
                  </label>
                </>
              )}

              {selected.type === 'price' && (
                <>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Currency Mode</span>
                    </div>
                    <div className="segmented">
                      {(['usd', 'native'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={`seg-btn ${selected.currencyMode === mode ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { currencyMode: mode })}
                        >
                          {mode === 'usd' ? 'Quote / USD' : 'Native (NFT)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-group">
                    <div className="field-label">
                      <span>Scale</span>
                    </div>
                    <div className="segmented">
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          className={`seg-btn ${selected.size === sz ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { size: sz })}
                        >
                          {sz.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-group">
                    <div className="field-label">
                      <span>Overline Label (optional)</span>
                    </div>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="e.g. FLOOR PRICE"
                      value={selected.label ?? ''}
                      onChange={(e) =>
                        onUpdateLayer(selected.id, {
                          label: e.target.value ? e.target.value : undefined,
                        })
                      }
                    />
                  </div>

                  <label className="toggle-row">
                    <span>Dim Fractional Cents</span>
                    <input
                      type="checkbox"
                      checked={selected.splitDecimals}
                      onChange={(e) =>
                        onUpdateLayer(selected.id, { splitDecimals: e.target.checked })
                      }
                    />
                  </label>
                </>
              )}

              {selected.type === 'delta' && (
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
                          className={`seg-btn ${selected.timeframe === tf ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { timeframe: tf })}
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
                          className={`seg-btn ${selected.style === st ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { style: st })}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {selected.type === 'sparkline' && (
                <>
                  <label className="toggle-row">
                    <span>Gradient Area Fill</span>
                    <input
                      type="checkbox"
                      checked={selected.fillArea}
                      onChange={(e) => onUpdateLayer(selected.id, { fillArea: e.target.checked })}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Current Point Dot</span>
                    <input
                      type="checkbox"
                      checked={selected.showDot}
                      onChange={(e) => onUpdateLayer(selected.id, { showDot: e.target.checked })}
                    />
                  </label>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Chart Height</span>
                      <span className="field-value">{selected.height}px</span>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={44}
                      max={110}
                      value={selected.height}
                      onChange={(e) =>
                        onUpdateLayer(selected.id, { height: Number(e.target.value) })
                      }
                    />
                  </div>
                </>
              )}

              {selected.type === 'stats' && (
                <div className="field-group">
                  <div className="field-label">
                    <span>Metrics (Pick 1–3)</span>
                    <span className="field-value">{selected.metrics.length}/3</span>
                  </div>
                  <div className="chip-grid">
                    {ALL_METRICS.map((m) => {
                      const active = selected.metrics.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className={`metric-chip ${active ? 'active' : ''}`}
                          onClick={() => {
                            if (active && selected.metrics.length <= 1) return;
                            const next = active
                              ? selected.metrics.filter((x) => x !== m.id)
                              : [...selected.metrics.slice(0, 2), m.id];
                            onUpdateLayer(selected.id, { metrics: next });
                          }}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selected.type === 'trending-strip' && (
                <div className="field-group">
                  <div className="field-label">
                    <span>Items Shown</span>
                    <span className="field-value">{selected.maxItems}</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={1}
                    max={4}
                    value={selected.maxItems}
                    onChange={(e) =>
                      onUpdateLayer(selected.id, { maxItems: Number(e.target.value) })
                    }
                  />
                </div>
              )}

              {selected.type === 'caption' && (
                <>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Caption Text</span>
                    </div>
                    <input
                      type="text"
                      className="text-input"
                      maxLength={60}
                      value={selected.text}
                      onChange={(e) => onUpdateLayer(selected.id, { text: e.target.value })}
                    />
                  </div>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Typeface</span>
                    </div>
                    <div className="segmented">
                      {(['display', 'sans', 'mono'] as const).map((font) => (
                        <button
                          key={font}
                          type="button"
                          className={`seg-btn ${selected.font === font ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { font })}
                        >
                          {font}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Size</span>
                      <span className="field-value">{selected.size}px</span>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={13}
                      max={36}
                      value={selected.size}
                      onChange={(e) => onUpdateLayer(selected.id, { size: Number(e.target.value) })}
                    />
                  </div>
                  <label className="toggle-row">
                    <span>Ink Pill Ribbon</span>
                    <input
                      type="checkbox"
                      checked={selected.pill}
                      onChange={(e) => onUpdateLayer(selected.id, { pill: e.target.checked })}
                    />
                  </label>
                </>
              )}

              {selected.type === 'stamp' && (
                <>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Stamp Label</span>
                    </div>
                    <input
                      type="text"
                      className="text-input"
                      maxLength={24}
                      value={selected.text}
                      onChange={(e) => onUpdateLayer(selected.id, { text: e.target.value })}
                    />
                  </div>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Tone</span>
                    </div>
                    <div className="chip-grid">
                      {(['emerald', 'ink', 'coral', 'amber', 'violet'] as const).map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          className={`metric-chip ${selected.tone === tone ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { tone })}
                        >
                          {tone}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Placement</span>
                    </div>
                    <div className="segmented">
                      {(['top-right', 'bottom-right', 'inline'] as const).map((placement) => (
                        <button
                          key={placement}
                          type="button"
                          className={`seg-btn ${selected.placement === placement ? 'active' : ''}`}
                          onClick={() => onUpdateLayer(selected.id, { placement })}
                        >
                          {placement.replace('-', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field-group">
                    <div className="field-label">
                      <span>Angle</span>
                      <span className="field-value">{selected.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={-24}
                      max={24}
                      value={selected.rotation}
                      onChange={(e) =>
                        onUpdateLayer(selected.id, { rotation: Number(e.target.value) })
                      }
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </section>
    </aside>
  );
}
