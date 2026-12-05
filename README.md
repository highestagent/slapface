# GeckoStamp

**Playful drag-and-drop NFT meme sticker desk and composable REST API powered by the CoinGecko API.**

GeckoStamp pairs a tactile, gamified sticker desk with a clean, composable HTTP and TypeScript API so you can turn live CoinGecko NFTs, coins, floor prices, 24h deltas, 7-day sparklines, trending collections, global stats (including Fear & Greed), and GeckoTerminal onchain pools into viral `512×512` transparent **WebP**, **PNG**, **SVG**, and **ZIP sticker packs** for Telegram, WhatsApp, Discord, and X.

---

## Features

- **Drag-and-Drop Viral NFT Meme Desk** — Drag live Trending NFTs, coins, data badges, and **19 hand-crafted meme props & kawaii charms** (`Laser Eyes`, `Deal Shades`, `Cope Tears`, `Whale Crown`, `Clown Nose`, `Sweat Drop`, `Pop Vein`, `Wen ???`, `Cash Wings`, `Gecko Buddy`, `Moon Rocket`, and more) straight onto the canvas. Drag to move with center snap guides, pull the yellow knob to scale, spin the pink lollipop handle to rotate, or double-click captions and stamps to edit inline.
- **1-Click Viral NFT 6-Pack Generator** — Pick any CoinGecko NFT collection (or call `GET /api/v1/stickers/meme-pack/:nftId`) to instantly cook a 6-sticker reaction pack (`Sweep`, `LFG Laser`, `Cope Tears`, `GM Whale`, `U Sold?!`, `Diamond Hands`) wired to live artwork and floor prices.
- **Market-Reactive Auto-Mood ("Vibe Sync") & Floor Battle VS Arena** — Let CoinGecko's live 24h floor move drive the comedy automatically (`VALHALLA PUMP`, `SWEEP MODE`, `CRAB WATCH`, `COPE MODE`, `REKT ALERT`), or pit two NFT collections head-to-head (`GET /api/v1/stickers/vs`) to auto-crown today's winner and roast the loser.
- **Animated GIF & Animated WebP Stickers + Zero-Backend Remix URLs** — Toggle live looping motion (`Bounce`, `Laser Zap`, `Wobble`, `Holo Float`), export transparent animated `.gif` / `.webp` stickers for X replies and chat apps, and share compressed `#s=...` Remix links so friends open your exact sticker and counter-meme in one click.
- **Telegram & Discord Bot Distribution** — Publish your sticker sheet straight to `https://t.me/addstickers/...` in one click via Telegram Bot API, run `/meme`, `/vs`, and `/pack` in Telegram groups or Discord servers (with native Ed25519 signature verification), and test bot commands live inside the Studio UI.
- **Organic Die-Cut Vinyl Contours & Playful Shells** — Render freeform stickers with automatic thick rounded white vinyl die-cut borders (`freeform`), or pick from 10 geometries (`cloud-puff`, `scalloped-seal`, `starburst`, `heart`, `speech-bubble`, `ticket-stub`, `pill`, `die-cut-card`, `squircle`, `circle-seal`), 10 pastel/pro palettes, and 5 finishes (`vinyl`, `gloss`, `holo`, `matte`, `outline`).
- **One-Click Share & Chat-Ready Packs** — Copy a crisp `512×512` transparent PNG straight to your clipboard, open an X share intent with live floor context, or export up to 30 stickers as a `.zip` pack (`WebP`, `PNG`, `SVG`, or `all` + `pack.json`).
- **Pixel-Matched Vector & Raster Pipeline** — One deterministic SVG renderer drives both the live browser desk and server-side `@resvg/resvg-js` + `sharp` exports using bundled OFL fonts (`Fredoka`, `Nunito`, `Plus Jakarta Sans`, `Space Grotesk`, `JetBrains Mono`) and Base64-inlined CoinGecko CDN artwork.
- **Automatic Demo / Pro / Keyless Auth** — Keep your CoinGecko API key private on the server in `.env`. In `auto` mode, GeckoStamp automatically handles Demo and Pro keys or runs cleanly in Keyless mode when no key is configured.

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

- **Sticker Desk UI:** `http://localhost:5173` (proxies `/api/*` to the Hono server)
- **REST API:** `http://localhost:3001/api/v1`

### Build & Run Production

```bash
npm run build
npm start
```

Serves both the REST API and the production Sticker Desk UI on `http://localhost:3001`.

### Deploy to Vercel

GeckoStamp ships with a Node.js Vercel Serverless entrypoint ([api/index.ts](./api/index.ts)) and [vercel.json](./vercel.json) preconfigured to serve the Vite frontend from Vercel's CDN, bundle the OFL `.ttf` fonts (`assets/fonts/**`) for server-side PNG/WebP/GIF rasterization, and cache CoinGecko API responses at the Edge (`s-maxage` + `stale-while-revalidate`).

1. Import the repository in Vercel (Node.js `22.x` is pinned via `engines` in `package.json`).
2. Add Environment Variables in **Project Settings → Environment Variables**:
   - `COINGECKO_API_KEY` — your CoinGecko Demo or Pro API key
   - `COINGECKO_API_PLAN` — `pro`, `demo`, `auto`, or `keyless` (set `pro` or `demo` explicitly to skip cold-start auto-detection)
   - _(Optional for bots)_ `PUBLIC_BASE_URL` (auto-detected from `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` if omitted), `TELEGRAM_BOT_TOKEN`, `TELEGRAM_OWNER_USER_ID`, `TELEGRAM_WEBHOOK_SECRET`, `DISCORD_APPLICATION_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN`
3. Deploy — then optionally point your Telegram webhook to `https://<your-domain>/api/v1/bots/telegram/webhook` and Discord Interactions Endpoint to `https://<your-domain>/api/v1/bots/discord/interactions`.

---

## Composable REST API (`/api/v1`)

### Market & Asset Data

| Method | Endpoint                                            | Description                                                                |
| ------ | --------------------------------------------------- | -------------------------------------------------------------------------- |
| `GET`  | `/api/v1/health`                                    | Service status, active CoinGecko plan mode, and cache stats                |
| `GET`  | `/api/v1/search?q=pudgy`                            | Unified search across coins, NFTs, categories, and exchanges               |
| `GET`  | `/api/v1/coins/markets`                             | Top or specific coins (`ids`, `vs_currency`, `per_page`, `sparkline`)      |
| `GET`  | `/api/v1/coins/:id`                                 | Detailed coin profile, logo, price, 24h/7d delta, and sparkline            |
| `GET`  | `/api/v1/coins/:id/chart`                           | Historical price series (`days`, `vs_currency`)                            |
| `GET`  | `/api/v1/nfts`                                      | Paginated NFT collections list                                             |
| `GET`  | `/api/v1/nfts/markets`                              | Top NFT collections with live images, floor prices, volume & chain filters |
| `GET`  | `/api/v1/nfts/:id`                                  | NFT collection artwork, native & USD floor price, volume, holders          |
| `GET`  | `/api/v1/trending`                                  | Live 24h trending coins, NFTs, and categories                              |
| `GET`  | `/api/v1/global`                                    | Global market cap, dominance, and Fear & Greed Index                       |
| `GET`  | `/api/v1/onchain/search?q=pepe`                     | GeckoTerminal DEX pool search                                              |
| `GET`  | `/api/v1/onchain/networks/:network/tokens/:address` | Live onchain token metadata and price                                      |
| `GET`  | `/api/v1/assets/image?url=...`                      | Strict CoinGecko CDN image proxy                                           |

### Composable Sticker & Meme Pack Endpoints

| Method | Endpoint                            | Description                                                                                            |
| ------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `GET`  | `/api/v1/stickers/presets`          | Starter recipes, shapes, finishes, palettes, meme props/charms, and layer types                        |
| `POST` | `/api/v1/stickers/resolve`          | Resolve one or more `DataSourceSpec` entries in a batched call                                         |
| `GET`  | `/api/v1/stickers/quick`            | One-line composable sticker renderer (`svg`, `png`, `webp`, `gif`, `awebp`, `?doodle=`, `?animation=`) |
| `GET`  | `/api/v1/stickers/auto-mood/:nftId` | Market-reactive Auto-Mood sticker (`JSON` or `?format=png\|webp\|gif\|awebp\|svg`)                     |
| `GET`  | `/api/v1/stickers/vs?a=...&b=...`   | Live Floor Battle VS sticker crowning today's 24h winner (`JSON` or `?format=...`)                     |
| `GET`  | `/api/v1/stickers/meme-pack/:nftId` | Generate a 6-sticker viral NFT meme pack (`JSON` or `?download=zip&format=webp`)                       |
| `POST` | `/api/v1/stickers/render`           | Render any full freeform or stacked `StickerSpec` JSON to `svg`, `png`, `webp`, `gif`, or `awebp`      |
| `POST` | `/api/v1/stickers/pack`             | Export up to 30 composed stickers as a chat-ready `.zip` archive (`+ pack.json`)                       |

### Telegram & Discord Bot Endpoints

| Method | Endpoint                             | Description                                                                         |
| ------ | ------------------------------------ | ----------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/bots/status`                | Bot readiness, webhook URLs, and slash command manifest (never exposes secrets)     |
| `POST` | `/api/v1/bots/telegram/publish-pack` | Rasterize 1–30 stickers to 512px WebP and publish a live `t.me/addstickers/` pack   |
| `POST` | `/api/v1/bots/telegram/webhook`      | Telegram webhook handling `/meme <nft> [gif]`, `/vs <a b>`, and `/pack <nft>`       |
| `POST` | `/api/v1/bots/discord/interactions`  | Discord Interactions endpoint with Ed25519 verification for `/meme`, `/vs`, `/pack` |
| `POST` | `/api/v1/bots/simulate`              | Zero-token command simulator used by the Studio UI Bot Hub                          |

To register Discord slash commands once your `.env` has `DISCORD_APPLICATION_ID` and `DISCORD_BOT_TOKEN`:

```bash
npm run register:discord
```

#### 1. Instant 6-Sticker Viral NFT Meme Pack (`GET`)

```bash
# Download a 6-sticker 512x512 WebP meme pack ZIP for Pudgy Penguins (live floor + artwork)
curl -sS "http://localhost:3001/api/v1/stickers/meme-pack/pudgy-penguins?download=zip&format=webp&size=512" \
  -o pudgy-meme-pack.zip

# Or fetch the 6 composable StickerSpec JSON objects to customize before rendering
curl -sS "http://localhost:3001/api/v1/stickers/meme-pack/milady-maker" | jq '.count'
```

#### 2. Quick Composable URL (`GET`)

```bash
# Freeform NFT meme sticker with Laser Eyes & live floor (512x512 transparent WebP)
curl -sS "http://localhost:3001/api/v1/stickers/quick?nft=pudgy-penguins&doodle=laser-eyes&caption=SWEEP%20IT!&shape=freeform&palette=candy-pop&finish=vinyl&format=webp&size=512" \
  -o pudgy-laser.webp

# Coin x NFT mashup on a holographic puffy cloud (512x512 transparent PNG)
curl -sS "http://localhost:3001/api/v1/stickers/quick?coin=ethereum&nft=bored-ape-yacht-club&shape=cloud-puff&finish=holo&palette=butter-mint&caption=GM!&format=png" \
  -o eth-bayc.png
```

#### 3. Full Freeform Composable Render (`POST`)

```bash
curl -sS -X POST "http://localhost:3001/api/v1/stickers/render" \
  -H "Content-Type: application/json" \
  -d '{
    "format": "webp",
    "size": 512,
    "spec": {
      "version": 1,
      "title": "Pudgy Laser Flex",
      "layout": "freeform",
      "shell": { "shape": "freeform", "palette": "candy-pop", "finish": "vinyl", "borderWidth": 14 },
      "sources": [
        { "sourceId": "nft:pudgy-penguins", "kind": "nft", "id": "pudgy-penguins" }
      ],
      "layers": [
        { "id": "cap-1", "type": "caption", "visible": true, "text": "LFG!!", "font": "bubbly", "size": 42, "color": "#FF2A55", "x": 256, "y": 90, "rotation": -5 },
        { "id": "img-1", "type": "asset-image", "visible": true, "sourceId": "nft:pudgy-penguins", "mask": "squircle", "size": 162, "x": 256, "y": 236, "rotation": -3 },
        { "id": "prop-1", "type": "doodle", "visible": true, "kind": "laser-eyes", "size": 142, "x": 266, "y": 218, "rotation": -3 },
        { "id": "price-1", "type": "price", "visible": true, "sourceId": "nft:pudgy-penguins", "currencyMode": "native", "size": "md", "label": "FLOOR", "x": 256, "y": 382, "rotation": 2 },
        { "id": "delta-1", "type": "delta", "visible": true, "sourceId": "nft:pudgy-penguins", "timeframe": "24h", "x": 374, "y": 324, "rotation": 8 }
      ]
    }
  }' \
  -o pudgy-laser.webp
```

#### 4. Fluent TypeScript Builder & Meme Pack Helper

```ts
import { createSticker, generateNftMemePack } from './src/shared/sticker';

// Build a custom freeform die-cut NFT meme sticker
const customMeme = createSticker({ title: 'Mad Lads Sweep', layout: 'freeform' })
  .useNft('mad-lads')
  .useCoin('solana', { vsCurrency: 'usd' })
  .shell({ shape: 'freeform', palette: 'candy-pop', finish: 'vinyl', borderWidth: 14 })
  .addCaption({ text: 'SWEEP IT!', font: 'bubbly', size: 38, color: '#FFD43B', x: 256, y: 92 })
  .addAssetImage({ sourceId: 'nft:mad-lads', mask: 'squircle', size: 158, x: 252, y: 236 })
  .addDoodle({ kind: 'shades', size: 112, x: 252, y: 214 })
  .addDoodle({ kind: 'money-wings', size: 84, x: 376, y: 162, rotation: 12 })
  .addPrice({ sourceId: 'nft:mad-lads', currencyMode: 'native', label: 'FLOOR', x: 256, y: 382 })
  .build();

// Or generate a full 6-sticker reaction pack for any NFT collection
const sixPack = generateNftMemePack('pudgy-penguins', 'Pudgy Penguins');
```

---

## Export Specifications

| Platform        | Recommended Format          | Dimensions                       | Background  |
| --------------- | --------------------------- | -------------------------------- | ----------- |
| **Telegram**    | WebP / Animated WebP / Push | `512 × 512` (`t.me/addstickers`) | Transparent |
| **WhatsApp**    | WebP / Animated WebP        | `512 × 512`                      | Transparent |
| **Discord / X** | PNG / Animated GIF (`.gif`) | `512 × 512` / `384 × 384`        | Transparent |
| **Web / Print** | SVG (`.svg`) + Remix `#s=`  | Scalable vector (`512` viewBox)  | Transparent |

### Desk Shortcuts

- **Drag** from the left Sticker Box onto the desk — Drop NFTs, coins, props, captions, or live data widgets anywhere
- **Double-click** a caption or stamp on the sticker — Inline text editing
- **Arrow keys** (`Shift + Arrow` for larger steps) — Nudge selected layer
- `⌘D` / `Ctrl+D` — Duplicate selected layer
- `Delete` / `Backspace` — Remove selected layer
- `⌘Z` / `Ctrl+Z` — Undo
- `⇧⌘Z` / `Ctrl+Shift+Z` — Redo
- `⌘E` / `Ctrl+E` — Quick export `512×512` WebP
- `Esc` — Deselect layer or close API modal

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

To enforce Prettier formatting automatically before every local commit:

```bash
git config core.hooksPath .githooks
```

---

## Security & Attribution

- Your `COINGECKO_API_KEY` stays strictly server-side in `.env` (gitignored) and is never sent to the browser or returned in API responses.
- Remote asset proxying (`/api/v1/assets/image`) enforces an HTTPS allowlist restricted to official `*.coingecko.com` CDN hosts.
- Market, coin, NFT, and onchain data is **Powered by [CoinGecko API](https://www.coingecko.com/en/api)**.

---

## License

Licensed under the **Apache License, Version 2.0**. See [LICENSE](./LICENSE) for full terms.
