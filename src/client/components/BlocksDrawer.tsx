import { useState } from 'react';
import {
  Activity,
  BadgeCheck,
  BarChart3,
  DollarSign,
  Flame,
  Image as ImageIcon,
  Plus,
  Stamp,
  Tag,
  TrendingUp,
  Type,
} from 'lucide-react';
import type { DataSourceSpec, StickerLayer } from '../../shared/sticker';

interface BlocksDrawerProps {
  sources: DataSourceSpec[];
  layerCount: number;
  onAddLayer: (type: StickerLayer['type'], sourceId?: string) => void;
}

const BLOCK_CATALOG: Array<{
  type: StickerLayer['type'];
  name: string;
  desc: string;
  needsSource: boolean;
  icon: typeof ImageIcon;
}> = [
  {
    type: 'asset-image',
    name: 'Asset Artwork / Logo',
    desc: 'Coin emblem or NFT artwork with die-cut mask',
    needsSource: true,
    icon: ImageIcon,
  },
  {
    type: 'identity',
    name: 'Identity & Ticker',
    desc: 'Asset name, symbol pill, rank & chain badge',
    needsSource: true,
    icon: Tag,
  },
  {
    type: 'price',
    name: 'Live Price / Floor',
    desc: 'Tabular hero price with two-tone decimals',
    needsSource: true,
    icon: DollarSign,
  },
  {
    type: 'delta',
    name: 'Percent Delta Pill',
    desc: '24h or 7d semantic green/red change badge',
    needsSource: true,
    icon: TrendingUp,
  },
  {
    type: 'sparkline',
    name: '7-Day Sparkline',
    desc: 'Smooth vector price curve with gradient fill',
    needsSource: true,
    icon: Activity,
  },
  {
    type: 'stats',
    name: 'Metrics Grid',
    desc: 'Market cap, volume, holders, ATH, Fear & Greed',
    needsSource: true,
    icon: BarChart3,
  },
  {
    type: 'trending-strip',
    name: 'Trending Top List',
    desc: 'Live ranked strip of trending coins or NFTs',
    needsSource: true,
    icon: Flame,
  },
  {
    type: 'caption',
    name: 'Custom Caption',
    desc: 'Editable slogan, callout ribbon, or tagline',
    needsSource: false,
    icon: Type,
  },
  {
    type: 'stamp',
    name: 'Graphic Stamp',
    desc: 'Angled collector seal (LIVE, WAGMI, FLOOR, HOT)',
    needsSource: false,
    icon: Stamp,
  },
];

export function BlocksDrawer({ sources, layerCount, onAddLayer }: BlocksDrawerProps) {
  const [targetSourceId, setTargetSourceId] = useState<string>('');
  const effectiveSource =
    sources.find((s) => s.sourceId === targetSourceId)?.sourceId ?? sources[0]?.sourceId ?? '';

  return (
    <aside className="drawer-panel">
      <div className="drawer-header">
        <div>
          <div className="drawer-title">Composable Blocks</div>
          <div className="drawer-subtitle">{layerCount}/12 layers on canvas</div>
        </div>
        <BadgeCheck size={16} color="var(--accent-emerald)" />
      </div>

      <div className="drawer-scroll">
        {sources.length > 0 && (
          <div className="field-group">
            <div className="section-label">
              <span>Bind New Data Blocks To</span>
            </div>
            <select
              className="select-input"
              value={effectiveSource}
              onChange={(e) => setTargetSourceId(e.target.value)}
            >
              {sources.map((src) => (
                <option key={src.sourceId} value={src.sourceId}>
                  {src.sourceId} ({src.kind.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <div className="section-label">
            <span>Click to Stack Layer</span>
          </div>
          <div className="blocks-grid">
            {BLOCK_CATALOG.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.type}
                  type="button"
                  className="block-card"
                  disabled={layerCount >= 12}
                  onClick={() =>
                    onAddLayer(
                      item.type,
                      item.needsSource ? effectiveSource || undefined : undefined,
                    )
                  }
                >
                  <div className="block-card-left">
                    <div className="block-icon-box">
                      <Icon size={16} />
                    </div>
                    <div>
                      <div className="block-name">{item.name}</div>
                      <div className="block-desc">{item.desc}</div>
                    </div>
                  </div>
                  <Plus size={14} color="var(--ink-muted)" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
