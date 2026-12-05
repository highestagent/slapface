import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import type { ExportFormat, StickerSpec } from '../../shared/sticker';

interface ApiModalProps {
  spec: StickerSpec;
  onClose: () => void;
}

function buildQuickUrl(spec: StickerSpec, format: ExportFormat): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';
  const params = new URLSearchParams();

  const coin = spec.sources.find((s) => s.kind === 'coin');
  const nft = spec.sources.find((s) => s.kind === 'nft');
  const trending = spec.sources.find((s) => s.kind === 'trending');
  const hasGlobal = spec.sources.some((s) => s.kind === 'global');

  if (coin && coin.kind === 'coin') {
    params.set('coin', coin.id);
    if (coin.vsCurrency && coin.vsCurrency !== 'usd') {
      params.set('vs_currency', coin.vsCurrency);
    }
  }
  if (nft && nft.kind === 'nft') params.set('nft', nft.id);
  if (trending && trending.kind === 'trending') params.set('trending', trending.category);
  if (hasGlobal) params.set('global', 'true');

  const blockNames = spec.layers
    .filter((l) => l.visible && l.type !== 'stamp' && l.type !== 'doodle')
    .map((l) => (l.type === 'asset-image' ? 'image' : l.type));
  if (blockNames.length > 0) {
    params.set('blocks', [...new Set(blockNames)].join(','));
  }

  const doodles = spec.layers
    .filter(
      (l): l is Extract<StickerSpec['layers'][number], { type: 'doodle' }> =>
        l.visible && l.type === 'doodle',
    )
    .map((l) => l.kind);
  if (doodles.length > 0) {
    params.set('doodle', [...new Set(doodles)].join(','));
  }

  params.set('shape', spec.shell.shape);
  params.set('finish', spec.shell.finish);
  params.set('palette', spec.shell.palette);

  const caption = spec.layers.find((l) => l.visible && l.type === 'caption');
  if (caption && caption.type === 'caption') {
    params.set('caption', caption.text);
  }
  const stamp = spec.layers.find((l) => l.visible && l.type === 'stamp');
  if (stamp && stamp.type === 'stamp') {
    params.set('stamp', stamp.text);
  }

  params.set('format', format);
  params.set('size', '512');

  return `${origin}/api/v1/stickers/quick?${params.toString()}`;
}

function buildTypeScriptSnippet(spec: StickerSpec): string {
  const lines: string[] = [
    `import { createSticker } from './src/shared/sticker';`,
    ``,
    `const spec = createSticker({ title: ${JSON.stringify(spec.title)}, layout: ${JSON.stringify(spec.layout)} })`,
  ];

  for (const src of spec.sources) {
    if (src.kind === 'coin') {
      lines.push(
        `  .useCoin(${JSON.stringify(src.id)}, { vsCurrency: ${JSON.stringify(src.vsCurrency ?? 'usd')} })`,
      );
    } else if (src.kind === 'nft') {
      lines.push(`  .useNft(${JSON.stringify(src.id)})`);
    } else if (src.kind === 'trending') {
      lines.push(
        `  .useTrending({ category: ${JSON.stringify(src.category)}, limit: ${src.limit} })`,
      );
    } else if (src.kind === 'global') {
      lines.push(`  .useGlobal()`);
    } else if (src.kind === 'onchain') {
      lines.push(`  .useOnchain(${JSON.stringify(src.network)}, ${JSON.stringify(src.address)})`);
    }
  }

  lines.push(
    `  .shell({ shape: ${JSON.stringify(spec.shell.shape)}, palette: ${JSON.stringify(spec.shell.palette)}, finish: ${JSON.stringify(spec.shell.finish)}, borderWidth: ${spec.shell.borderWidth} })`,
  );

  for (const layer of spec.layers.filter((l) => l.visible)) {
    switch (layer.type) {
      case 'asset-image':
        lines.push(
          `  .addAssetImage({ sourceId: ${JSON.stringify(layer.sourceId)}, mask: ${JSON.stringify(layer.mask)}, size: ${layer.size} })`,
        );
        break;
      case 'identity':
        lines.push(
          `  .addIdentity({ sourceId: ${JSON.stringify(layer.sourceId)}, showRank: ${layer.showRank} })`,
        );
        break;
      case 'price':
        lines.push(
          `  .addPrice({ sourceId: ${JSON.stringify(layer.sourceId)}, currencyMode: ${JSON.stringify(layer.currencyMode)}, size: ${JSON.stringify(layer.size)} })`,
        );
        break;
      case 'delta':
        lines.push(
          `  .addDelta({ sourceId: ${JSON.stringify(layer.sourceId)}, timeframe: ${JSON.stringify(layer.timeframe)} })`,
        );
        break;
      case 'sparkline':
        lines.push(
          `  .addSparkline({ sourceId: ${JSON.stringify(layer.sourceId)}, fillArea: ${layer.fillArea} })`,
        );
        break;
      case 'stats':
        lines.push(
          `  .addStats({ sourceId: ${JSON.stringify(layer.sourceId)}, metrics: ${JSON.stringify(layer.metrics)} })`,
        );
        break;
      case 'trending-strip':
        lines.push(
          `  .addTrendingStrip({ sourceId: ${JSON.stringify(layer.sourceId)}, maxItems: ${layer.maxItems} })`,
        );
        break;
      case 'caption':
        lines.push(
          `  .addCaption({ text: ${JSON.stringify(layer.text)}, font: ${JSON.stringify(layer.font)}, pill: ${layer.pill} })`,
        );
        break;
      case 'stamp':
        lines.push(
          `  .addStamp({ text: ${JSON.stringify(layer.text)}, tone: ${JSON.stringify(layer.tone)}, rotation: ${layer.rotation}${layer.x !== undefined ? `, x: ${Math.round(layer.x)}, y: ${Math.round(layer.y ?? 256)}` : ''} })`,
        );
        break;
      case 'doodle':
        lines.push(
          `  .addDoodle({ kind: ${JSON.stringify(layer.kind)}, size: ${layer.size}, rotation: ${layer.rotation}${layer.x !== undefined ? `, x: ${Math.round(layer.x)}, y: ${Math.round(layer.y ?? 256)}` : ''} })`,
        );
        break;
    }
  }

  lines.push(`  .build();`);
  return lines.join('\n');
}

export function ApiModal({ spec, onClose }: ApiModalProps) {
  const [tab, setTab] = useState<'quick' | 'post' | 'ts'>('quick');
  const [format, setFormat] = useState<ExportFormat>('webp');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const quickUrl = useMemo(() => buildQuickUrl(spec, format), [format, spec]);
  const curlQuick = `curl -sS "${quickUrl}" -o sticker.${format}`;
  const curlPost = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';
    const payload = JSON.stringify({ spec, format, size: 512 }, null, 2);
    return `curl -sS -X POST "${origin}/api/v1/stickers/render" \\\n  -H "Content-Type: application/json" \\\n  -d '${payload}' \\\n  -o sticker.${format}`;
  }, [format, spec]);
  const tsCode = useMemo(() => buildTypeScriptSnippet(spec), [spec]);

  const copyText = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="drawer-title">Composable Sticker API</div>
            <div className="drawer-subtitle">
              Render this exact sticker programmatically via HTTP or TypeScript
            </div>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div className="segmented" style={{ flex: '1 1 260px', maxWidth: 400, minWidth: 0 }}>
              <button
                type="button"
                className={`seg-btn ${tab === 'quick' ? 'active' : ''}`}
                onClick={() => setTab('quick')}
              >
                Quick GET
              </button>
              <button
                type="button"
                className={`seg-btn ${tab === 'post' ? 'active' : ''}`}
                onClick={() => setTab('post')}
              >
                POST JSON
              </button>
              <button
                type="button"
                className={`seg-btn ${tab === 'ts' ? 'active' : ''}`}
                onClick={() => setTab('ts')}
              >
                TypeScript
              </button>
            </div>

            <div className="segmented" style={{ flex: '0 1 200px', minWidth: 170 }}>
              {(['webp', 'png', 'gif', 'svg'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={`seg-btn ${format === fmt ? 'active' : ''}`}
                  onClick={() => setFormat(fmt)}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {tab === 'quick' && (
            <>
              <div className="code-block-wrap">
                <div className="code-block-head">
                  <span>GET /api/v1/stickers/quick</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <a
                      href={quickUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mini-pill-btn"
                      style={{
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <ExternalLink size={11} /> Open
                    </a>
                    <button
                      type="button"
                      className="mini-pill-btn"
                      onClick={() => copyText('url', quickUrl)}
                    >
                      {copiedKey === 'url' ? <Check size={11} /> : <Copy size={11} />} Copy URL
                    </button>
                  </div>
                </div>
                <pre className="code-pre">{quickUrl}</pre>
              </div>

              <div className="code-block-wrap">
                <div className="code-block-head">
                  <span>cURL</span>
                  <button
                    type="button"
                    className="mini-pill-btn"
                    onClick={() => copyText('curl-quick', curlQuick)}
                  >
                    {copiedKey === 'curl-quick' ? <Check size={11} /> : <Copy size={11} />} Copy
                  </button>
                </div>
                <pre className="code-pre">{curlQuick}</pre>
              </div>
            </>
          )}

          {tab === 'post' && (
            <div className="code-block-wrap">
              <div className="code-block-head">
                <span>POST /api/v1/stickers/render (Full Composable Spec)</span>
                <button
                  type="button"
                  className="mini-pill-btn"
                  onClick={() => copyText('curl-post', curlPost)}
                >
                  {copiedKey === 'curl-post' ? <Check size={11} /> : <Copy size={11} />} Copy
                </button>
              </div>
              <pre className="code-pre">{curlPost}</pre>
            </div>
          )}

          {tab === 'ts' && (
            <div className="code-block-wrap">
              <div className="code-block-head">
                <span>Fluent TypeScript Composable Builder</span>
                <button
                  type="button"
                  className="mini-pill-btn"
                  onClick={() => copyText('ts', tsCode)}
                >
                  {copiedKey === 'ts' ? <Check size={11} /> : <Copy size={11} />} Copy
                </button>
              </div>
              <pre className="code-pre">{tsCode}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
