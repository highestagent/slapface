<div align="center">

<img src="assets/og-card.png" alt="SlapFace — cook live crypto meme stickers" width="760" />

# SlapFace

### Turn any coin, NFT, or contract address into a live, animated meme sticker, then take it to X, Telegram, and Discord.

**[Open the studio →](https://slapface.vercel.app)** · [Memecoin raids](#memecoin-raid-kit) · [NFT memes](#nft-meme-engine) · [Remix links](#share-links-and-remixes) · [Bots](#slapface-bots) · [AI agents (MCP)](#mcp-server) · [API](#sticker-api) · [Self-host](#run-it-yourself)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhighestagent%2Fslapface)
&nbsp;
![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-2F6BFF)
![Powered by CoinGecko API](https://img.shields.io/badge/data-CoinGecko%20API-8DC63F)
![Node 22](https://img.shields.io/badge/node-22.x-23202A)

</div>

https://github.com/user-attachments/assets/e03a831b-cfb8-44c7-a620-2f2caf86d2eb

<p align="center"><sub>▶ The 64-second tour, sound on: live stickers, GIF exports, remix links, memecoin raids, and the Telegram bot.</sub></p>

<br />

<table align="center">
  <tr>
    <td align="center"><img src="docs/readme/raid-pepe.gif" width="170" alt="$PEPE raid sticker" /></td>
    <td align="center"><img src="docs/readme/flip-pepe-wif.gif" width="170" alt="$PEPE vs $WIF flippening sticker" /></td>
    <td align="center"><img src="docs/readme/mcap-bonk.gif" width="170" alt="$BONK market cap milestone sticker" /></td>
    <td align="center"><img src="docs/readme/meme-pudgy.gif" width="170" alt="Pudgy Penguins auto-mood sticker" /></td>
    <td align="center"><img src="docs/readme/vs-pudgy-bayc.png" width="170" alt="Pudgy Penguins vs BAYC floor battle sticker" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Raid sticker</b><br /><code>/raid pepe gif</code></sub></td>
    <td align="center"><sub><b>Flippening</b><br /><code>/flip pepe wif</code></sub></td>
    <td align="center"><sub><b>MCAP milestone</b><br /><code>/mcap bonk gif</code></sub></td>
    <td align="center"><sub><b>NFT Vibe Sync</b><br /><code>/meme pudgy-penguins gif</code></sub></td>
    <td align="center"><sub><b>Floor battle</b><br /><code>/vs pudgy-penguins bored-ape-yacht-club</code></sub></td>
  </tr>
</table>

<p align="center"><sub>Unedited exports from the SlapFace renderer. Prices, floors, and market caps are pulled live from CoinGecko at render time.</sub></p>

---

## Why SlapFace

Crypto Twitter runs on memes, and memes about money go stale the moment the price moves. SlapFace makes stickers that are **wired to the market**:

- **The numbers are live, not pasted in.** Every price tag, floor, 24h move, market cap bar, and 7-day chart on a sticker comes from CoinGecko. Render it again tomorrow and it says what the market says tomorrow.
- **The market writes the joke.** Vibe Sync reads the 24h move and dresses the sticker for it: laser eyes and a crown on a pump, cope tears and "I'M FINE" on a dump.
- **Any ticker, any contract.** Paste `$PEPE`, `wif`, a Solana mint, or a Base/ETH `0x…` address. Brand-new tokens that aren't listed on CoinGecko yet resolve through GeckoTerminal DEX pools.
- **It moves.** Any sticker exports as a transparent looping **GIF** or **animated WebP**, using the same animation code as the live preview.
- **It spreads.** Short links unfurl as 1200×630 cards, every share is one click away from a remix, and packs publish straight to Telegram.
- **Agents can drive it.** The built-in MCP server lets Claude, Cursor, or any MCP client look up a coin, cook the GIF, zip the pack, and post the link in one conversation.
- **No signup, no API key required.** The studio, bots, and API all run in keyless mode. Add a CoinGecko key when you need higher rate limits.

---

## What you can make

### Memecoin raid kit

Built for raids, community chats, and CT reply guys.

<p align="center"><img src="docs/readme/raid-pack-wif.png" width="100%" alt="$WIF raid 6-pack: Send It, Higher, Jeets Out, Buy The Dip, Chart Flex, $250M Next" /></p>

- **Paste any contract address or `$ticker`.** It resolves CoinGecko coins, raw Solana and EVM contract addresses, explicit `network:address` pairs (`solana:…`, `base:0x…`), and unlisted DEX tokens via GeckoTerminal.
- **Raid 6-pack in one click:** _Send It_, _Higher_, _Jeets Out_, _Buy The Dip_, _Chart Flex_, and a _Next Milestone_ sticker. Each one shows live MCAP, price, 24h move, or the 7-day chart. Download as a ZIP or publish as a Telegram pack.
- **Memecoin Flippening Arena.** Put two coins head to head and get the multiple the underdog needs to flip the leader (e.g. `10.9X TO FLIP`). One-tap matchups: PEPE vs WIF, DOGE vs SHIB, BONK vs WIF, SPX vs PEPE.
- **MCAP milestones.** A live progress bar toward the next psychological tier, from $100K up to $1T, or a custom target.
- **Slap your community mascot.** Upload your project's PNG mascot, bind it to a live ticker or CA, and it becomes the star of every raid sticker and 6-pack. It's auto-sized to stay crisp in PNG, GIF, and Telegram WebP exports.
- **Trending memecoins** from CoinGecko's `meme-token` category, one tap from a sticker.

### NFT meme engine

- **Vibe Sync (auto-mood).** The collection's live 24h floor move picks the mood, props, and caption across five tiers: `VALHALLA PUMP`, `SWEEP MODE`, `CRAB WATCH`, `COPE MODE`, `REKT ALERT`.
- **Floor Battle VS Arena.** Pick two collections. The 24h winner gets crowned (`MOGGED!!`) and the loser gets `COOKED`.
- **1-click NFT 6-pack:** _Sweep_, _LFG Laser_, _Cope Tears_, _GM Whale_, _U Sold?!_, _Diamond_, all using the collection's real artwork and live floor.
- **Top NFT collections gallery** with chain filters for Ethereum, Solana, Bitcoin Ordinals, Base, Abstract, and ApeChain, plus search across every CoinGecko collection.

### Motion: GIF and animated WebP

Flip a sticker from _Still_ to **Bounce**, **Laser Zap**, **Wobble**, or **Holo Float** and it loops on the desk right away. Export it as:

- **Animated Sticker GIF**: transparent, 10 frames at 85 ms, loops forever. Made for X replies and Discord.
- **Animated WebP Sticker**: transparent and looping, for Telegram and WhatsApp.

The live preview and the server exporter share one animation function, so the file you download moves exactly like the sticker on screen. Bots can send GIFs too (`/meme pudgy-penguins gif`).

### The sticker studio

A tactile, toy-like desk that works on desktop and mobile.

- **Drag and drop** NFTs, coins, props, captions, and live data widgets from the Sticker Box (_NFTs · Memes · Coins · Data · Style · Pack_).
- **19 hand-drawn props:** Laser Eyes, Deal Shades, Cope Tears, Whale Crown, Clown Nose, Sweat Drop, Pop Vein, Wen ???, Cash Wings, Gecko Buddy, Sparkles, Moon Rocket, Candy Heart, Diamond, Cozy Flame, Pastel Arc, Sleepy Moon, Zap Bolt, Pop Star.
- **Live data widgets:** Price / Floor, Mood % Pill, 7d Squiggle, Bubbly Text, Name & Rank, MCAP Goal, Stats Bubbles, Trending NFTs, Fear & Greed.
- **Real editing controls:** snap guides, scale knob, rotate handle, inline caption editing (double-click), multi-select with marquee and ⌘A, group move/scale/rotate, duplicate, and undo/redo.
- **Looks:** an organic die-cut vinyl contour (`freeform`) or 10 shapes (puffy cloud, scalloped seal, starburst, heart, speech bubble, ticket stub, pill, vinyl card, squircle, circle seal), 10 palettes, and 5 finishes (vinyl, gloss, holo, matte, outline).
- **Meme Roll!** rolls a fresh viral sticker in one tap. Crafting earns XP up the ranks: _Meme Rookie → Floor Sweeper → Sticker Wizard → Viral Legend_.
- **Meme Sheet.** Collect up to 30 stickers, then export a ZIP pack or push the whole sheet to Telegram.

---

## Share links and remixes

<p align="center"><img src="docs/readme/share-card.png" width="640" alt="1200×630 SlapFace share card for a Pudgy Penguins sticker" /></p>

Every sticker can travel as a link that both unfurls and remixes:

- **Post Meme on X** copies the PNG to your clipboard and drafts the post with the live price and a remix link: _"Pudgy Penguins — SWEEP MODE · 2.10 ETH live on @coingecko · Remix on SlapFace 👇"_.
- **Short links** (`/m/k7Qx2pZ9`) unfurl on X, Discord, and Telegram as a 1200×630 card rendered from the sticker itself.
- **One-click remix.** Opening a link drops the visitor into the studio in remix mode. They swap in their own coin or NFT and the props and caption stay while the live data changes. Instant counter-meme.
- **Self-cleaning.** Links expire after 14 days (configurable) and a daily cron prunes them. Creation is rate-limited per IP.
- **Zero-backend fallback.** `#s=` remix URLs carry the whole sticker, compressed, in the URL fragment, with no storage at all.
- **Shareable landing URLs** that unfurl as live cards: `/nft/pudgy-penguins`, `/vs/pudgy-penguins/bored-ape-yacht-club`, `/coin/pepe`, `/flip/pepe/dogwifcoin`.

---

## SlapFace Bots

Bring SlapFace into the chats where raids actually happen. The studio's **Bots** hub has one-click _Add to Telegram_ and _Add to Discord_ flows and a live command playground.

| Telegram                   | Discord                                        | What it does                                  |
| -------------------------- | ---------------------------------------------- | --------------------------------------------- |
| `/raid <ticker\|CA> [gif]` | `/raid token:<ticker\|CA> animated:true`       | Live memecoin raid sticker or GIF             |
| `/flip <coinA> <coinB>`    | `/flip left:<coin> right:<coin> animated:true` | Memecoin flippening VS battle                 |
| `/mcap <ticker\|CA> [gif]` | `/mcap token:<ticker\|CA> animated:true`       | Market cap milestone progress flex            |
| `/raidpack <ticker\|CA>`   | —                                              | Publish a 6-sticker memecoin pack to Telegram |
| `/meme <nft> [gif]`        | `/meme nft:<slug> animated:true`               | Vibe Sync NFT sticker or GIF                  |
| `/vs <nftA> <nftB>`        | `/vs left:<slug> right:<slug> animated:true`   | Live NFT floor battle                         |
| `/pack <nft>`              | `/pack nft:<slug>`                             | 6-sticker NFT reaction pack                   |

- **Telegram sticker packs in one click.** Stickers are rasterized to 512×512 transparent WebP and published as an installable `t.me/addstickers/<pack>_by_<bot>` link, from the studio's _Push Pack to Telegram_ or from `/pack` and `/raidpack` in chat.
- **Discord** uses native slash commands with Ed25519 request verification.

---

## MCP server

SlapFace ships a [Model Context Protocol](https://modelcontextprotocol.io) server, so AI agents can make stickers the same way the studio and bots do. Ask _"make a raid kit for $BONK"_ and the agent looks up the live numbers, renders the GIF, zips the Telegram pack, and hands back a share link. Results come with preview images, so the agent can check its work.

### Connect

**Hosted, nothing to install.** The endpoint is `https://slapface.vercel.app/mcp` (Streamable HTTP).

```bash
claude mcp add --transport http slapface https://slapface.vercel.app/mcp
```

In Claude's apps, add the URL as a custom connector. In Cursor, put it in `.cursor/mcp.json`:

```json
{ "mcpServers": { "slapface": { "url": "https://slapface.vercel.app/mcp" } } }
```

**Local (stdio), which can also save files to disk.** From a clone, run `npm install && npm run build:mcp`, then point your client at the bundle:

```json
{
  "mcpServers": {
    "slapface": {
      "command": "node",
      "args": ["/absolute/path/to/slapface/dist/mcp/stdio.js"],
      "env": { "SLAPFACE_OUTPUT_DIR": "/absolute/path/to/stickers" }
    }
  }
}
```

With Claude Code: `claude mcp add slapface -- node /absolute/path/to/slapface/dist/mcp/stdio.js`.

### Tools

| Area      | Tools                                                                                                                |
| --------- | -------------------------------------------------------------------------------------------------------------------- |
| Discover  | `search_assets`, `get_trending`, `list_memecoins`, `lookup_memecoin` (tickers or raw CAs), `get_nft_collection`      |
| Memecoins | `make_raid_sticker`, `make_flip_battle`, `make_mcap_milestone`, `make_raid_pack` (optional custom mascot)            |
| NFTs      | `make_nft_mood_sticker`, `make_nft_floor_battle`, `make_nft_meme_pack`                                               |
| Studio    | `compose_sticker` (shapes, finishes, palettes, doodles), `render_sticker` (any `StickerSpec`), `get_sticker_catalog` |
| Share     | `share_sticker` (short `/m/<id>` link with a 1200×630 card)                                                          |
| Bots      | `try_bot_command` (dry-run `/raid`, `/flip`, `/pack`, …), `get_bot_links`                                            |

Every sticker result includes:

- a one-line headline with the live move
- a JSON block with prices, mood, and milestone
- live render URLs for `png`, `gif`, `webp`, `awebp`, and `svg` (they re-render with fresh prices)
- a share page
- a small PNG preview

The local server adds `save_to`, which writes the sticker or `.zip` pack to disk, and `mascot_path`, which reads a mascot image. Large mascots are shrunk to fit automatically.

Agents also get:

- **Resources:**
  - `slapface://guide`: which tool to use, and the `StickerSpec` format
  - `slapface://catalog`: every shape, finish, palette, and doodle
  - `slapface://recipes/{id}`: starter specs to remix
- **Prompts:** `raid_kit`, `flippening`, and `nft_floor_report`, multi-step workflows that clients can show as slash commands.

| Variable (local server) | Default                       | Purpose                                               |
| ----------------------- | ----------------------------- | ----------------------------------------------------- |
| `SLAPFACE_API_URL`      | `https://slapface.vercel.app` | API to call. Use `http://localhost:3001` for dev.     |
| `SLAPFACE_OUTPUT_DIR`   | working directory             | Base folder for relative `save_to` and `mascot_path`. |
| `SLAPFACE_PREVIEW_SIZE` | `384`                         | Preview image size in px. `0` turns previews off.     |
| `SLAPFACE_TIMEOUT_MS`   | `45000`                       | Per-request API timeout.                              |

Self-hosted deployments serve the same endpoint at `/mcp` (`http://localhost:3001/mcp` in dev). To check a setup, run `npm run mcp:smoke`. Add `--built` to test the bundle, or `--remote <url>` to test a hosted endpoint.

---

## Export formats

| Destination            | Format                                          | Size                      | Background  |
| ---------------------- | ----------------------------------------------- | ------------------------- | ----------- |
| **X / Discord**        | PNG (clipboard) · Animated GIF                  | 512 × 512 · GIF 384 × 384 | Transparent |
| **Telegram**           | WebP · Animated WebP · live sticker pack        | 512 × 512                 | Transparent |
| **WhatsApp**           | WebP · Animated WebP                            | 512 × 512                 | Transparent |
| **Web / print / edit** | SVG (self-contained, artwork inlined)           | Vector                    | Transparent |
| **Bulk**               | ZIP pack (WebP, PNG, SVG, or all) + `pack.json` | Up to 30 stickers         | Transparent |

---

## Run it yourself

### Prerequisites

- Node.js **22.x** (pinned in `package.json` `engines`)
- npm 10+

### Local development

```bash
npm install
cp .env.example .env   # every variable is optional
npm run dev
```

- **Studio:** http://localhost:5173 (Vite, proxies `/api/*` to the API)
- **API:** http://localhost:3001/api/v1

With no `COINGECKO_API_KEY`, SlapFace runs keyless against the public CoinGecko and GeckoTerminal APIs. Add a Pro or Demo key for higher limits. The key stays on the server.

### Production build

```bash
npm run build
npm start              # serves the API and the built studio on http://localhost:3001
```

### Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhighestagent%2Fslapface)

The repo is preconfigured ([vercel.json](./vercel.json), [api/index.ts](./api/index.ts)):

- the studio is served from Vercel's CDN;
- the API runs as one Node function with the fonts bundled for PNG/WebP/GIF rendering;
- CoinGecko-backed responses are edge-cached (`s-maxage` + `stale-while-revalidate`);
- share pages (`/m/*`, `/nft/*`, `/vs/*`, `/coin/*`, `/flip/*`) are rewritten to the API;
- a daily cron (`0 4 * * *`) cleans up expired short links.

Connect a **Vercel Blob** store so short links persist across function instances. Then point your bots at:

- Telegram webhook → `https://<your-domain>/api/v1/bots/telegram/webhook`
- Discord Interactions Endpoint → `https://<your-domain>/api/v1/bots/discord/interactions`, then run `npm run register:discord` once.

### Environment variables

| Variable                                                              | Used for                 | Notes                                                                                     |
| --------------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------- |
| `COINGECKO_API_KEY`                                                   | Market data              | Optional. Blank means keyless mode.                                                       |
| `PORT`                                                                | Local server             | Defaults to `3001`.                                                                       |
| `PUBLIC_BASE_URL`                                                     | Share links, bot embeds  | Auto-detected on Vercel from `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`.              |
| `BLOB_READ_WRITE_TOKEN`                                               | Persistent short links   | Set by connecting Vercel Blob. Without it, links are kept in memory (fine for local dev). |
| `SHARE_TTL_DAYS`                                                      | Short links              | Defaults to `14`.                                                                         |
| `CRON_SECRET`                                                         | Link cleanup cron        | When set, `/api/v1/shares/cleanup` requires `Authorization: Bearer <secret>`.             |
| `TELEGRAM_BOT_TOKEN`                                                  | Telegram bot             | From [@BotFather](https://t.me/BotFather).                                                |
| `TELEGRAM_OWNER_USER_ID`                                              | Telegram pack publishing | Telegram sticker sets must be owned by a user account.                                    |
| `TELEGRAM_WEBHOOK_SECRET`                                             | Telegram webhook         | Verifies incoming webhook calls.                                                          |
| `DISCORD_APPLICATION_ID` · `DISCORD_PUBLIC_KEY` · `DISCORD_BOT_TOKEN` | Discord bot              | From the Discord Developer Portal.                                                        |

---

## Sticker API

Everything the studio and bots do is available over a plain HTTP API at `/api/v1`. Sticker endpoints return `StickerSpec` JSON by default. Add `?format=svg|png|webp|gif|awebp` (and `size=128–1024`) to get the rendered file.

### Memecoins

| Method | Endpoint                             | Description                                                                                   |
| ------ | ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `GET`  | `/memecoins/markets`                 | Top `meme-token` coins with sparklines (`order`, `per_page`, `page`)                          |
| `GET`  | `/memecoins/resolve?q=<ticker\|CA>`  | Resolve a ticker, contract address, or `network:address` into live token data                 |
| `GET`  | `/stickers/raid/:query`              | Live raid sticker for a ticker or CA                                                          |
| `GET`  | `/stickers/raid-pack/:query`         | 6-sticker raid pack (`?download=zip&format=webp\|png\|svg\|all`)                              |
| `POST` | `/stickers/raid-pack`                | Raid pack with your mascot: `{ "query": "wif", "customImageUrl": "data:image/png;base64,…" }` |
| `GET`  | `/stickers/flip?a=pepe&b=dogwifcoin` | Memecoin flippening VS sticker                                                                |
| `GET`  | `/stickers/mcap/:query`              | MCAP milestone sticker (`?target=<usd>` for a custom goal)                                    |

### NFTs and composition

| Method | Endpoint                     | Description                                                                                                   |
| ------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/stickers/auto-mood/:nftId` | Vibe Sync sticker driven by the live 24h floor move                                                           |
| `GET`  | `/stickers/vs?a=…&b=…`       | NFT floor battle VS sticker                                                                                   |
| `GET`  | `/stickers/meme-pack/:nftId` | 6-sticker NFT reaction pack (`?download=zip&format=webp`)                                                     |
| `GET`  | `/stickers/quick`            | One-URL sticker: `?nft=` / `?coin=`, `doodle`, `caption`, `shape`, `palette`, `finish`, `animation`, `format` |
| `POST` | `/stickers/render`           | Render any `StickerSpec` to `svg`, `png`, `webp`, `gif`, or `awebp`                                           |
| `POST` | `/stickers/pack`             | Export up to 30 stickers as a ZIP with `pack.json`                                                            |
| `POST` | `/stickers/resolve`          | Batch-resolve the live data behind a spec's sources                                                           |
| `GET`  | `/stickers/presets`          | Recipes, shapes, palettes, finishes, props, and layer types                                                   |

### Sharing and cards

| Method | Endpoint                              | Description                                                             |
| ------ | ------------------------------------- | ----------------------------------------------------------------------- |
| `POST` | `/shares`                             | Save a sticker. Returns a `/m/:id` short link, OG image URL, and expiry |
| `GET`  | `/shares/:id`                         | Fetch a shared sticker spec                                             |
| `GET`  | `/shares/:id/og.png`                  | 1200×630 card for a short link                                          |
| `GET`  | `/og/nft/:nftId` · `/og/coin/:query`  | Stateless 1200×630 cards (nothing stored)                               |
| `GET`  | `/og/vs?a=…&b=…` · `/og/flip?a=…&b=…` | Stateless battle cards                                                  |
| `GET`  | `/shares/cleanup`                     | TTL cleanup, run by the daily cron                                      |

### Bots

| Method | Endpoint                      | Description                                                           |
| ------ | ----------------------------- | --------------------------------------------------------------------- |
| `GET`  | `/bots/status`                | Bot readiness, invite links, and command list (never exposes secrets) |
| `POST` | `/bots/telegram/publish-pack` | Publish 1–30 stickers as a live `t.me/addstickers/` pack              |
| `POST` | `/bots/telegram/webhook`      | Telegram command handler                                              |
| `POST` | `/bots/discord/interactions`  | Discord slash-command handler (Ed25519-verified)                      |
| `POST` | `/bots/simulate`              | Try any bot command without a bot token                               |

### Market data

| Method | Endpoint                                             | Description                                                    |
| ------ | ---------------------------------------------------- | -------------------------------------------------------------- |
| `GET`  | `/health`                                            | Status, CoinGecko connection mode, cache stats                 |
| `GET`  | `/search?q=pudgy`                                    | Search coins, NFTs, categories, and exchanges                  |
| `GET`  | `/coins/markets` · `/coins/:id` · `/coins/:id/chart` | Coin lists, profiles, and price history                        |
| `GET`  | `/nfts` · `/nfts/markets` · `/nfts/:id`              | NFT collections, top collections by chain, collection detail   |
| `GET`  | `/trending` · `/global`                              | Trending coins/NFTs/categories, global stats with Fear & Greed |
| `GET`  | `/onchain/search?q=pepe`                             | GeckoTerminal DEX pool search                                  |
| `GET`  | `/onchain/networks/:network/tokens/:address`         | Onchain token price and metadata                               |
| `GET`  | `/assets/image?url=…`                                | CoinGecko CDN image proxy (HTTPS allowlist)                    |

### Examples

```bash
API=http://localhost:3001/api/v1

# Animated raid GIF for a Solana contract address
curl -sS "$API/stickers/raid/EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm?format=gif&size=384" -o raid.gif

# $WIF raid 6-pack as a Telegram-ready WebP ZIP
curl -sS "$API/stickers/raid-pack/dogwifcoin?download=zip&format=webp" -o wif-raid-pack.zip

# How many X does $WIF need to flip $PEPE?
curl -sS "$API/stickers/flip?a=pepe&b=dogwifcoin&format=png" -o flip.png

# Pudgy Penguins Vibe Sync sticker as a looping animated WebP
curl -sS "$API/stickers/auto-mood/pudgy-penguins?format=awebp" -o pudgy.webp

# One-URL custom sticker: laser eyes, holo finish, bouncing
curl -sS "$API/stickers/quick?nft=pudgy-penguins&doodle=laser-eyes&caption=SWEEP%20IT!&finish=holo&animation=bounce&format=gif" -o sweep.gif
```

<details>
<summary><b>Render a fully custom sticker with <code>POST /stickers/render</code></b></summary>

```bash
curl -sS -X POST "$API/stickers/render" \
  -H "Content-Type: application/json" \
  -d '{
    "format": "webp",
    "size": 512,
    "spec": {
      "version": 1,
      "title": "Pudgy Laser Flex",
      "layout": "freeform",
      "shell": { "shape": "freeform", "palette": "candy-pop", "finish": "vinyl", "borderWidth": 14 },
      "sources": [{ "sourceId": "nft:pudgy-penguins", "kind": "nft", "id": "pudgy-penguins" }],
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

</details>

### TypeScript

The sticker engine in [`src/shared/sticker`](./src/shared/sticker) is plain TypeScript with no framework or DOM dependencies, so the same code runs in the browser, on the server, and in bots.

```ts
import {
  createSticker,
  generateNftMemePack,
  generateMemecoinRaidPack,
  encodeRemixToken,
} from './src/shared/sticker';

// Compose a sticker with the fluent builder
const sweep = createSticker({ title: 'Mad Lads Sweep', layout: 'freeform' })
  .useNft('mad-lads')
  .shell({ shape: 'freeform', palette: 'candy-pop', finish: 'holo', animation: 'bounce' })
  .addCaption({ text: 'SWEEP IT!', font: 'bubbly', size: 38, color: '#FFD43B', x: 256, y: 92 })
  .addAssetImage({ sourceId: 'nft:mad-lads', mask: 'squircle', size: 158, x: 252, y: 236 })
  .addDoodle({ kind: 'shades', size: 112, x: 252, y: 214 })
  .addPrice({ sourceId: 'nft:mad-lads', currencyMode: 'native', label: 'FLOOR', x: 256, y: 382 })
  .build();

// Generate whole packs
const nftPack = generateNftMemePack('pudgy-penguins', 'Pudgy Penguins'); // 6 StickerSpecs
const raidPack = generateMemecoinRaidPack(token); // token from GET /memecoins/resolve

// Zero-backend remix link
const url = `https://slapface.vercel.app/#s=${encodeRemixToken(sweep)}`;
```

---

## How it works

- **One renderer everywhere.** `renderStickerSvg` in [`src/shared/sticker/renderer.ts`](./src/shared/sticker/renderer.ts) turns a `StickerSpec` plus live data into SVG. The studio draws that SVG directly. The server rasterizes it with `@resvg/resvg-js` (PNG), `sharp` (WebP and animated WebP), and `gifenc` (GIF). Bots and share cards use the same path, so every surface is pixel-identical.
- **Live data layer.** A cached CoinGecko client handles coins, NFTs, trending, global, and memecoin categories, plus GeckoTerminal for onchain tokens. Artwork is inlined as Base64 so exports are fully self-contained.
- **Stack:** React 19 + Vite (studio), Hono on Node (API), Zod schemas shared by client and server, Vercel Functions + Blob + Cron in production.

```text
src/
├── client/            React studio: desk, Sticker Box, Peel & Share menu, Bots hub
├── server/
│   ├── routes/        market · stickers · shares · bots
│   └── services/      CoinGecko client, rasterizer, OG cards, share store, Telegram, Discord
├── shared/sticker/    schema, builder, renderer, animator, remix, NFT + memecoin generators
└── mcp/
    ├── api/           typed SlapFace API client + live render-URL builders
    ├── tools/         MCP tools by domain: discovery · memecoins · nfts · studio · sharing · bots
    ├── server.ts      transport-agnostic MCP server factory (+ resources, prompts)
    └── stdio.ts · http.ts   local stdio entry · hosted /mcp route
api/index.ts           Vercel Function entrypoint
assets/fonts/          Bundled OFL fonts (Fredoka, Nunito, Plus Jakarta Sans, Space Grotesk, JetBrains Mono)
```

---

## Development

```bash
npm run dev           # API (tsx watch) + studio (Vite) together
npm run typecheck     # strict TypeScript
npm run lint          # ESLint
npm run test          # Vitest unit + API integration tests
npm run format        # Prettier
npm run verify        # format:check + typecheck + lint + test
npm run mcp           # run the MCP server over stdio from source
npm run mcp:smoke     # call the MCP's tools against a real API
```

Turn on the pre-commit Prettier hook with `git config core.hooksPath .githooks`.

<details>
<summary><b>Studio keyboard shortcuts</b></summary>

| Shortcut                     | Action                           |
| ---------------------------- | -------------------------------- |
| Double-click caption / stamp | Edit text inline                 |
| Arrow keys (`Shift` for ×3)  | Nudge selection                  |
| `⌘A` / `Ctrl+A`              | Select all layers                |
| `⌘D` / `Ctrl+D`              | Duplicate selection              |
| `Delete` / `Backspace`       | Remove selection                 |
| `⌘Z` / `⇧⌘Z`                 | Undo / redo                      |
| `⌘E` / `Ctrl+E`              | Quick export 512×512 WebP        |
| `Esc`                        | Deselect or close the open panel |

</details>

---

## Security and attribution

- `COINGECKO_API_KEY` and bot tokens stay server-side. They are never sent to the browser or returned by any endpoint, `/bots/status` included.
- The image proxy only fetches HTTPS images from official `*.coingecko.com` hosts.
- Short-link creation is rate-limited and size-capped, and links expire automatically.
- The hosted `/mcp` endpoint is stateless and never touches the filesystem. Only the local stdio server can read or write files, and only at paths the agent passes it.
- Market, NFT, and onchain data is **powered by the [CoinGecko API](https://www.coingecko.com/en/api)** and GeckoTerminal.

## License

[Apache License 2.0](./LICENSE)
