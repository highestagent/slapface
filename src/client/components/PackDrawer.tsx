import { useState } from 'react';
import { Download, FolderArchive, PackagePlus, Trash2 } from 'lucide-react';
import { renderStickerSvg } from '../../shared/sticker';
import { IMAGE_PROXY_PREFIX, exportPackDownload, triggerBlobDownload } from '../lib/api';
import type { PackEntry } from '../state/useStudioStore';

interface PackDrawerProps {
  packName: string;
  items: PackEntry[];
  onChangePackName: (name: string) => void;
  onAddCurrent: () => void;
  onRemoveItem: (id: string) => void;
  onLoadItem: (entry: PackEntry) => void;
  onNotify: (msg: string) => void;
}

export function PackDrawer({
  packName,
  items,
  onChangePackName,
  onAddCurrent,
  onRemoveItem,
  onLoadItem,
  onNotify,
}: PackDrawerProps) {
  const [packFormat, setPackFormat] = useState<'webp' | 'png' | 'svg' | 'all'>('webp');
  const [thumbTheme, setThumbTheme] = useState<'dark' | 'light'>('dark');
  const [exporting, setExporting] = useState(false);

  const handleExportPack = async () => {
    if (items.length === 0) return;
    setExporting(true);
    try {
      const safeName =
        packName
          .trim()
          .replace(/[^a-zA-Z0-9 _-]/g, '')
          .slice(0, 60) || 'geckostamp-pack';
      const blob = await exportPackDownload({
        name: safeName,
        format: packFormat,
        size: 512,
        stickers: items.map((item) => item.spec),
      });
      const slug = safeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerBlobDownload(blob, `${slug}.zip`);
      onNotify(`Exported ${items.length}-sticker ZIP pack`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Pack export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <aside className="drawer-panel">
      <div className="drawer-header">
        <div>
          <div className="drawer-title">Sticker Pack</div>
          <div className="drawer-subtitle">{items.length}/30 chat-ready stickers</div>
        </div>
        <FolderArchive size={16} color="var(--ink-secondary)" />
      </div>

      <div className="drawer-scroll">
        <div className="field-group">
          <div className="field-label">
            <span>Pack Name</span>
          </div>
          <input
            type="text"
            className="text-input"
            value={packName}
            maxLength={60}
            onChange={(e) => onChangePackName(e.target.value)}
            placeholder="my-gecko-pack"
          />
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>Bundle Format (512×512)</span>
          </div>
          <div className="segmented">
            {(['webp', 'png', 'svg', 'all'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                className={`seg-btn ${packFormat === fmt ? 'active' : ''}`}
                onClick={() => setPackFormat(fmt)}
              >
                {fmt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button type="button" className="btn btn-emerald" onClick={onAddCurrent}>
            <PackagePlus size={14} />
            <span>Save Current Sticker</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={items.length === 0 || exporting}
            onClick={handleExportPack}
          >
            <Download size={14} />
            <span>{exporting ? 'Building ZIP…' : `Download Pack ZIP (${items.length})`}</span>
          </button>
        </div>

        <div>
          <div className="section-label">
            <span>Saved Stickers</span>
            <button
              type="button"
              className="mini-pill-btn"
              onClick={() => setThumbTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {thumbTheme === 'dark' ? 'Dark Chat' : 'Light Chat'}
            </button>
          </div>

          {items.length === 0 ? (
            <div
              className="source-card"
              style={{ flexDirection: 'column', alignItems: 'flex-start' }}
            >
              <div className="source-title">Your pack is empty</div>
              <div className="drawer-subtitle">
                Compose a coin or NFT sticker on the canvas and click &ldquo;Save Current
                Sticker&rdquo; to build a Telegram, WhatsApp, or Discord pack.
              </div>
            </div>
          ) : (
            <div className="pack-grid">
              {items.map((entry) => {
                const thumbSvg = renderStickerSvg(entry.spec, entry.resolvedSnapshot, {
                  size: 140,
                  includeGuides: false,
                  imageProxyPrefix: IMAGE_PROXY_PREFIX,
                });
                return (
                  <div className="pack-card" key={entry.id}>
                    <div
                      className="pack-thumb"
                      style={{
                        background: thumbTheme === 'dark' ? '#1E1F22' : '#EEF2F6',
                        cursor: 'pointer',
                      }}
                      onClick={() => onLoadItem(entry)}
                      title="Click to load onto canvas"
                      dangerouslySetInnerHTML={{ __html: thumbSvg }}
                    />
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 4,
                      }}
                    >
                      <span className="layer-name" title={entry.spec.title}>
                        {entry.spec.title}
                      </span>
                      <button
                        type="button"
                        className="tiny-icon-btn"
                        title="Remove from pack"
                        onClick={() => onRemoveItem(entry.id)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="source-card"
          style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}
        >
          <div className="section-label" style={{ marginBottom: 0 }}>
            <span>Chat Export Ready</span>
          </div>
          <div className="drawer-subtitle">
            Telegram &amp; WhatsApp: 512×512 transparent WebP · Discord: 512×512 transparent PNG ·
            Includes pack.json manifest.
          </div>
        </div>
      </div>
    </aside>
  );
}
