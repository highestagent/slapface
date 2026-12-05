# GeckoStamp

**Composable crypto sticker studio and REST API powered by the CoinGecko API.**

GeckoStamp combines a tactile web workbench with a clean, composable HTTP and TypeScript API so you can mix live CoinGecko data—coins, logos, prices, 24h deltas, 7-day sparklines, NFT collection artwork and floor prices, trending lists, global market stats (including Fear & Greed Index), and GeckoTerminal onchain pools—into chat-ready `512×512` transparent **WebP**, **PNG**, portable **SVG**, and **ZIP sticker packs** for Telegram, WhatsApp, and Discord.

---

## Features

- **Composable Data & Layer Architecture** — Bind 1 to 6 live CoinGecko sources (`coin`, `nft`, `trending`, `global`, `onchain`) to a single sticker and stack reorderable blocks (`asset-image`, `identity`, `price`, `delta`, `sparkline`, `stats`, `trending-strip`, `caption`, `stamp`).
- **Die-Cut Shells & Material Finishes** — Choose from 6 geometries (`die-cut-card`, `squircle`, `circle-seal`, `pill`, `ticket-stub`, `speech-bubble`), 6 curated palettes, custom color overrides, and 5 finishes (`vinyl`, `gloss`, `holo`, `matte`, `outline`).
- **Pixel-Matched Vector & Raster Exports** — A single deterministic SVG renderer powers both the live studio preview and server-side `@resvg/resvg-js` + `sharp` rasterization using bundled OFL fonts (`Plus Jakarta Sans`, `Space Grotesk`, `JetBrains Mono`) and Base64-inlined CoinGecko CDN imagery.
- **Chat-Ready Sticker Packs** — Collect up to 30 stickers in the Pack Tray and export a `.zip` bundle containing numbered `512×512` transparent stickers plus a `pack.json` manifest.
- **Automatic Demo / Pro / Keyless Auth** — Keep your CoinGecko API key private on the server in `.env`. In `auto` mode, GeckoStamp automatically handles Demo and Pro endpoints or falls back cleanly to Keyless mode when no key is set.

---

## Quick Start

### Prerequisites

- Node.js `>= 20`
- npm `>= 10`

### Setup

```bash
npm install
cp .env.example .env
```

Edit `.env` to add your CoinGecko API key (optional—leave blank for Keyless mode):

```env
COINGECKO_API_KEY=your_coingecko_api_key_here
COINGECKO_API_PLAN=auto
PORT=3001
```

### Run in Development

```bash
npm run dev
```

- **Studio UI:** `http://localhost:5173` (proxies `/api/*` to the Hono server)
- **REST API:** `http://localhost:3001/api/v1`

### Build & Run Production

```bash
npm run build
npm start
```

Serves both the REST API and the production Studio UI on `http://localhost:3001`.

---

## Composable REST API (`/api/v1`)

### Market & Asset Data

| Method | Endpoint                                            | Description                                                           |
| ------ | --------------------------------------------------- | --------------------------------------------------------------------- |
| `GET`  | `/api/v1/health`                                    | Service status, active CoinGecko plan mode, and cache stats           |
| `GET`  | `/api/v1/search?q=pudgy`                            | Unified search across coins, NFTs, categories, and exchanges          |
| `GET`  | `/api/v1/coins/markets`                             | Top or specific coins (`ids`, `vs_currency`, `per_page`, `sparkline`) |
| `GET`  | `/api/v1/coins/:id`                                 | Detailed coin profile, logo, price, 24h/7d delta, and sparkline       |
| `GET`  | `/api/v1/coins/:id/chart`                           | Historical price series (`days`, `vs_currency`)                       |
| `GET`  | `/api/v1/nfts`                                      | Paginated NFT collections list                                        |
| `GET`  | `/api/v1/nfts/:id`                                  | NFT collection artwork, native & USD floor price, volume, holders     |
| `GET`  | `/api/v1/trending`                                  | Live 24h trending coins, NFTs, and categories                         |
| `GET`  | `/api/v1/global`                                    | Global market cap, dominance, and Fear & Greed Index                  |
| `GET`  | `/api/v1/onchain/search?q=pepe`                     | GeckoTerminal DEX pool search                                         |
| `GET`  | `/api/v1/onchain/networks/:network/tokens/:address` | Live onchain token metadata and price                                 |
| `GET`  | `/api/v1/assets/image?url=...`                      | Strict CoinGecko CDN image proxy                                      |

### Composable Sticker Endpoints

| Method | Endpoint                   | Description                                                              |
| ------ | -------------------------- | ------------------------------------------------------------------------ |
| `GET`  | `/api/v1/stickers/presets` | Starter recipes, shapes, finishes, palettes, and layer types             |
| `POST` | `/api/v1/stickers/resolve` | Resolve one or more `DataSourceSpec` entries in a batched call           |
| `GET`  | `/api/v1/stickers/quick`   | One-line composable sticker renderer (`svg`, `png`, `webp`)              |
| `POST` | `/api/v1/stickers/render`  | Render any full composable `StickerSpec` JSON to `svg`, `png`, or `webp` |
| `POST` | `/api/v1/stickers/pack`    | Export up to 30 composed stickers as a chat-ready `.zip` archive         |

#### 1. Quick Composable URL (`GET`)

```bash
# Bitcoin vinyl die-cut sticker (512x512 transparent WebP for Telegram / WhatsApp)
curl -sS "http://localhost:3001/api/v1/stickers/quick?coin=bitcoin&blocks=image,identity,price,delta,sparkline&finish=vinyl&format=webp&size=512" \
  -o btc-sticker.webp

# Composable Coin x NFT mashup (512x512 transparent PNG)
curl -sS "http://localhost:3001/api/v1/stickers/quick?coin=ethereum&nft=pudgy-penguins&shape=speech-bubble&finish=holo&palette=obsidian-gold&caption=GM&format=png" \
  -o eth-pudgy.png
```

#### 2. Full Composable Render (`POST`)

```bash
curl -sS -X POST "http://localhost:3001/api/v1/stickers/render" \
  -H "Content-Type: application/json" \
  -d '{
    "format": "webp",
    "size": 512,
    "spec": {
      "version": 1,
      "title": "Solana Floor Flex",
      "shell": { "shape": "squircle", "palette": "gecko-mint", "finish": "gloss", "borderWidth": 14 },
      "sources": [
        { "sourceId": "coin:solana", "kind": "coin", "id": "solana", "vsCurrency": "usd" },
        { "sourceId": "nft:mad-lads", "kind": "nft", "id": "mad-lads" }
      ],
      "layers": [
        { "id": "img-1", "type": "asset-image", "visible": true, "sourceId": "coin:solana", "mask": "circle", "size": 60 },
        { "id": "img-2", "type": "asset-image", "visible": true, "sourceId": "nft:mad-lads", "mask": "squircle", "size": 60 },
        { "id": "price-1", "type": "price", "visible": true, "sourceId": "coin:solana", "size": "lg", "splitDecimals": true },
        { "id": "delta-1", "type": "delta", "visible": true, "sourceId": "coin:solana", "timeframe": "24h" },
        { "id": "stats-1", "type": "stats", "visible": true, "sourceId": "nft:mad-lads", "metrics": ["volume_24h", "holders"] },
        { "id": "stamp-1", "type": "stamp", "visible": true, "text": "LIVE", "tone": "emerald", "rotation": -7, "placement": "top-right" }
      ]
    }
  }' \
  -o solana-flex.webp
```

#### 3. Fluent TypeScript Composable Builder

```ts
import { createSticker } from './src/shared/sticker';

const spec = createSticker({ title: 'BTC × Pudgy Flex' })
  .useCoin('bitcoin', { vsCurrency: 'usd' })
  .useNft('pudgy-penguins')
  .shell({ shape: 'die-cut-card', palette: 'paper-ink', finish: 'vinyl', borderWidth: 14 })
  .addAssetImage({ sourceId: 'coin:bitcoin', mask: 'circle', size: 62 })
  .addAssetImage({ sourceId: 'nft:pudgy-penguins', mask: 'squircle', size: 62 })
  .addPrice({ sourceId: 'coin:bitcoin', splitDecimals: true, size: 'lg' })
  .addDelta({ sourceId: 'coin:bitcoin', timeframe: '24h' })
  .addSparkline({ sourceId: 'coin:bitcoin', fillArea: true, showDot: true })
  .addStamp({ text: 'LIVE', tone: 'emerald', rotation: -6 })
  .build();
```

---

## Export Specifications

| Platform        | Recommended Format | Dimensions                      | Background  |
| --------------- | ------------------ | ------------------------------- | ----------- |
| **Telegram**    | WebP (`.webp`)     | `512 × 512`                     | Transparent |
| **WhatsApp**    | WebP (`.webp`)     | `512 × 512`                     | Transparent |
| **Discord**     | PNG (`.png`)       | `512 × 512`                     | Transparent |
| **Web / Print** | SVG (`.svg`)       | Scalable vector (`512` viewBox) | Transparent |

### Studio Shortcuts

- `⌘Z` / `Ctrl+Z` — Undo
- `⇧⌘Z` / `Ctrl+Shift+Z` — Redo
- `⌘E` / `Ctrl+E` — Quick export `512×512` WebP
- `Esc` — Close API modal

---

## Development & Formatting

```bash
npm run format        # Format all source files with Prettier
npm run format:check  # Verify formatting
npm run typecheck     # Strict TypeScript check
npm run lint          # Run ESLint
npm run test          # Run Vitest unit & API integration tests
npm run verify        # Run format:check, typecheck, lint, and test
```

To enforce formatting automatically before every local commit:

```bash
git config core.hooksPath .githooks
```

---

## Security & Attribution

- Your `COINGECKO_API_KEY` stays strictly server-side in `.env` (gitignored) and is never sent to the browser or returned in API responses.
- Remote asset proxying (`/api/v1/assets/image`) enforces an HTTPS allowlist restricted to official CoinGecko CDN hosts (`coin-images.coingecko.com`, `assets.coingecko.com`, `www.coingecko.com`).
- Market, coin, NFT, and onchain data is **Powered by [CoinGecko API](https://www.coingecko.com/en/api)**.

---

## License

Licensed under the **Apache License, Version 2.0**. See [LICENSE](./LICENSE) for full terms.
