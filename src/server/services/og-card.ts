import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import {
  escapeXml,
  formatCompactCurrency,
  formatSignedPercent,
  truncateText,
  type ResolvedSourceMap,
  type StickerSpec,
} from '../../shared/sticker/index.js';
import { renderStickerOutput } from './rasterizer.js';

function resolveBundledFontFiles(): string[] {
  const candidates = [
    path.resolve(process.cwd(), 'assets/fonts'),
    path.resolve(process.cwd(), 'dist/client/fonts'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      const files = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.ttf'))
        .map((f) => path.join(dir, f));
      if (files.length > 0) return files;
    }
  }
  return [];
}

function extractSubtitle(spec: StickerSpec, resolved: ResolvedSourceMap): string {
  const nftSources = spec.sources.filter((s) => s.kind === 'nft');
  if (nftSources.length >= 2) {
    const a = resolved[nftSources[0]!.sourceId];
    const b = resolved[nftSources[1]!.sourceId];
    if (a?.kind === 'nft' && b?.kind === 'nft') {
      return `${truncateText(a.name, 18)} vs ${truncateText(b.name, 18)} · Live Floor Battle`;
    }
  }
  if (nftSources.length === 1) {
    const nft = resolved[nftSources[0]!.sourceId];
    if (nft?.kind === 'nft') {
      const floor =
        nft.floorPriceNative !== null
          ? `${nft.floorPriceNative.toFixed(2)} ${nft.nativeCurrencySymbol}`
          : 'Live Floor';
      const delta = formatSignedPercent(nft.floorChange24hUsd);
      return `${truncateText(nft.name, 22)} · ${floor} (${delta} 24h)`;
    }
  }
  const tokenSources = spec.sources.filter((s) => s.kind === 'coin' || s.kind === 'onchain');
  if (tokenSources.length >= 2) {
    const a = resolved[tokenSources[0]!.sourceId];
    const b = resolved[tokenSources[1]!.sourceId];
    const symA = a?.kind === 'coin' || a?.kind === 'onchain' ? `$${a.symbol.toUpperCase()}` : null;
    const symB = b?.kind === 'coin' || b?.kind === 'onchain' ? `$${b.symbol.toUpperCase()}` : null;
    if (symA && symB) {
      return `${symA} vs ${symB} · Memecoin Flippening Battle`;
    }
  }
  if (tokenSources.length === 1) {
    const tok = resolved[tokenSources[0]!.sourceId];
    if (tok?.kind === 'coin') {
      const mcap = tok.marketCap ? `MCAP ${formatCompactCurrency(tok.marketCap)}` : null;
      const price =
        tok.currentPrice !== null
          ? `$${tok.currentPrice.toLocaleString('en-US', { maximumFractionDigits: 4 })}`
          : null;
      const delta = formatSignedPercent(tok.priceChange24h);
      return `$${tok.symbol.toUpperCase()} · ${mcap ?? price ?? 'Live'} (${delta} 24h)`;
    }
    if (tok?.kind === 'onchain') {
      const mcap = tok.marketCapUsd ? `MCAP ${formatCompactCurrency(tok.marketCapUsd)}` : null;
      const delta = formatSignedPercent(tok.priceChange24h);
      return `$${tok.symbol.toUpperCase()} (${tok.network.toUpperCase()}) · ${mcap ?? 'Live DEX'} (${delta} 24h)`;
    }
  }
  return 'Live Coins, Memecoins, Charts & NFT Sticker Studio';
}

function buildOgBackdropSvg(title: string, subtitle: string): string {
  const safeTitle = escapeXml(truncateText(title || 'SlapFace Meme', 32));
  const safeSub = escapeXml(truncateText(subtitle, 54));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="dotGrid" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="14" cy="14" r="2.2" fill="rgba(255,255,255,0.22)" />
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="#2F6BFF" />
  <rect width="1200" height="630" fill="url(#dotGrid)" />

  <!-- Subtle dark vignette border -->
  <rect x="20" y="20" width="1160" height="590" rx="34" fill="none" stroke="#23202A" stroke-width="6" opacity="0.22" />

  <!-- Right editorial card column -->
  <g transform="translate(612, 118)">
    <!-- Brand pill -->
    <rect x="0" y="0" width="214" height="54" rx="27" fill="#FFD43B" stroke="#23202A" stroke-width="4" />
    <g transform="translate(12, 8)">
      <circle cx="19" cy="19" r="18" fill="#FFFFFF" stroke="#23202A" stroke-width="3" />
      <circle cx="14" cy="16" r="2.6" fill="#23202A" />
      <circle cx="24" cy="16.5" r="2.6" fill="#23202A" />
      <path d="M 12 22 C 14.5 27.5, 23.5 27.5, 26 22.5" stroke="#23202A" stroke-width="2.8" stroke-linecap="round" fill="none" />
    </g>
    <text x="64" y="36" font-family="Fredoka, Nunito, sans-serif" font-size="28" font-weight="700" fill="#23202A">SlapFace</text>

    <!-- Main headline -->
    <text x="0" y="132" font-family="Fredoka, Nunito, sans-serif" font-size="50" font-weight="700" fill="#FFFFFF" stroke="#23202A" stroke-width="7" paint-order="stroke fill" stroke-linejoin="round">${safeTitle}</text>

    <!-- Live CoinGecko subtitle -->
    <text x="0" y="188" font-family="Nunito, sans-serif" font-size="25" font-weight="800" fill="#FFF8EE">${safeSub}</text>

    <!-- Playful CTA button -->
    <g transform="translate(0, 236)">
      <rect x="0" y="6" width="386" height="68" rx="34" fill="#23202A" />
      <rect x="0" y="0" width="386" height="68" rx="34" fill="#FF5C93" stroke="#23202A" stroke-width="4" />
      <text x="193" y="44" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF">Remix on SlapFace →</text>
    </g>

    <!-- Powered by CoinGecko badge -->
    <g transform="translate(0, 344)">
      <rect x="0" y="0" width="268" height="36" rx="18" fill="#FFF8EE" stroke="#23202A" stroke-width="3" />
      <circle cx="22" cy="18" r="7" fill="#16A34A" stroke="#23202A" stroke-width="2.2" />
      <text x="40" y="24" font-family="Nunito, sans-serif" font-size="16" font-weight="800" fill="#23202A" letter-spacing="0.4">LIVE VIA COINGECKO API</text>
    </g>
  </g>
</svg>`;
}

/**
 * Renders a crisp 1200x630 OpenGraph / Twitter `summary_large_image` social preview PNG
 * featuring the live rendered sticker on SlapFace's signature Cobalt Pop dotted mat.
 */
export async function renderOgCardPng(
  spec: StickerSpec,
  resolved: ResolvedSourceMap,
): Promise<Buffer> {
  const [stickerPng, backdropPng] = await Promise.all([
    renderStickerOutput(spec, resolved, 'png', { size: 512, includeGuides: false }),
    Promise.resolve().then(() => {
      const svg = buildOgBackdropSvg(spec.title, extractSubtitle(spec, resolved));
      const fontFiles = resolveBundledFontFiles();
      const resvg = new Resvg(svg, {
        fitTo: { mode: 'width', value: 1200 },
        font: {
          fontFiles,
          loadSystemFonts: false,
          defaultFontFamily: 'Fredoka',
        },
      });
      return Buffer.from(resvg.render().asPng());
    }),
  ]);

  return sharp(backdropPng)
    .composite([{ input: stickerPng.buffer, left: 60, top: 59 }])
    .png({ compressionLevel: 8 })
    .toBuffer();
}
