<div align="center">

<img src="assets/og-card.png" alt="SlapFace — cook live crypto meme stickers" width="760" />

# SlapFace

### Turn any coin, NFT, or contract address into a live, animated meme sticker, then take it to X, Telegram, and Discord.

**[Open the studio →](https://slapface.vercel.app)** · [Memecoin raids](#memecoin-raid-kit) · [NFT memes](#nft-meme-engine) · [Remix links](#share-links-and-remixes) · [Bots](#slapface-bots) · [Solana Blinks](#solana-blinks) · [AI agents (MCP)](#mcp-server) · [CoinGecko API](#how-coingecko-api-is-used) · [Solana](#how-solana-is-used) · [Self-host](#run-it-yourself)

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

## Solana Blinks

Any Solana token's raid sticker can travel as a **Blink** (a [Solana Action](https://solana.com/docs/advanced/actions)): a link that unfurls on X and in Blink-aware wallets as the live sticker with **Buy** buttons.

- **In the studio:** resolve a token in the CA Raid Kit, then press **Share as Solana Blink**. SlapFace checks that the token trades on Solana and copies its `slapface.vercel.app/coin/<token>` link. `/actions.json` maps that link to the Solana Action, so Blink-aware wallets and clients render it as the Blink, and anyone else lands on the sticker in the studio.
- **What the viewer sees:** the live raid sticker as the card image, the price and 24h move from CoinGecko, and buttons to buy with 0.1, 0.5 or 1 SOL, or a custom amount.
- **What happens on Buy:** SlapFace asks Jupiter for the best SOL → token route and returns an **unsigned** swap transaction for the viewer's own wallet. The wallet shows and simulates it; the viewer decides whether to sign. SlapFace never holds keys or funds.
- **Solana only:** tokens with no Solana deployment (for example PEPE on Ethereum) get a clear "Solana tokens only" message instead of a Blink.

| Endpoint                                         | Purpose                                                                                 |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `GET /actions.json`                              | Maps `/coin/*` share links to the Action API, so Blink clients recognise SlapFace links |
| `GET /api/actions/raid/:token`                   | Blink metadata: live sticker icon, title, and buy buttons                               |
| `POST /api/actions/raid/:token/buy?amount=<SOL>` | Body `{ "account": "<wallet>" }` → unsigned Jupiter swap transaction                    |

`:token` accepts a CoinGecko id (`dogwifcoin`), a ticker, a Solana mint, or `solana:<mint>`. To make SlapFace links unfurl as Blinks directly on X, register the domain with Dialect's Blinks registry.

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

## How it works

- **One renderer everywhere.** `renderStickerSvg` in [`src/shared/sticker/renderer.ts`](./src/shared/sticker/renderer.ts) turns a `StickerSpec` plus live data into SVG. The studio draws that SVG directly. The server rasterizes it with `@resvg/resvg-js` (PNG), `sharp` (WebP and animated WebP), and `gifenc` (GIF). Bots and share cards use the same path, so every surface is pixel-identical.
- **Live data layer.** A cached CoinGecko client handles coins, NFTs, trending, global, and memecoin categories, plus GeckoTerminal for onchain tokens. Artwork is inlined as Base64 so exports are fully self-contained.
- **Stack:** React 19 + Vite (studio), Hono on Node (API), Zod schemas shared by client and server, Vercel Functions + Blob + Cron in production.

---

## How CoinGecko API is used

CoinGecko is SlapFace's entire data layer. Every number on a sticker comes from it at render time. The client lives in [`src/server/services/coingecko.ts`](./src/server/services/coingecko.ts) and works with a Demo or Pro key, or keyless.

| Endpoint                                                                | What it powers                                                                                                      |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `/search`, `/coins/markets`, `/coins/{id}`                              | Ticker and name lookup, live price, 24h move and market cap on raid stickers, MCAP milestones, the Flippening Arena |
| `/coins/{id}/market_chart`                                              | 7-day sparklines and Chart Flex stickers                                                                            |
| `/nfts/list`, `/nfts/markets`, `/nfts/{id}`                             | The NFT gallery (sorted by cap, volume, or what's hot, filtered by chain), floor prices, Floor Battles, Auto-Mood   |
| `/search/trending`, `/global`                                           | Trending picks and market-mood widgets                                                                              |
| `/onchain/search/pools`, `/onchain/networks/{network}/tokens/{address}` | GeckoTerminal lookup for raw contract addresses and brand-new tokens that aren't listed on CoinGecko yet            |

Responses are cached server-side (60 s for markets and onchain data, 90–180 s for coin detail, trending and charts, 2–5 min for NFTs and search), so stickers stay fresh without wasting rate limit. The same data feeds the Telegram and Discord bots, share-link cards, and the MCP server. Every sticker carries a "Powered by CoinGecko" credit.

## How Solana is used

SlapFace reads Solana onchain data through CoinGecko's GeckoTerminal endpoints:

- **Blinks with Jupiter swaps.** Every Solana token's sticker can be shared as a Solana Action / Blink with Buy buttons. SlapFace resolves the token's Solana mint from CoinGecko (`platforms.solana`) or GeckoTerminal, then returns an unsigned Jupiter SOL → token swap for the viewer's wallet to sign. See [Solana Blinks](#solana-blinks).

- **Any Solana token, even minutes old.** Paste a Solana mint address (or `solana:<mint>`) and SlapFace finds it in GeckoTerminal's Solana DEX pools and reads the live price, 24h move, volume and liquidity, so a token can get a sticker before it's listed anywhere.
- **Solana memecoins up front.** WIF, BONK and POPCAT are one-tap quick picks in the studio, and the raid kit, milestone and flippening stickers work for any Solana token.
- **Solana NFTs.** The NFT gallery has a Solana filter that lists Solana collections with their live floors.
- **In the chat.** The Telegram bot's `/raid` command accepts Solana contract addresses directly, so a community can make raid stickers for its token without leaving the group.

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
