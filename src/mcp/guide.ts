/** Agent-facing guidance: server instructions (sent on initialize) and the long-form guide resource. */

export const SERVER_INSTRUCTIONS = `SlapFace turns live CoinGecko market data into crypto stickers, GIFs and share cards.

- Memecoins: make_raid_sticker, make_flip_battle, make_mcap_milestone, make_raid_pack. Accept tickers ($PEPE), CoinGecko ids, names, or raw Solana/EVM contract addresses.
- NFTs: make_nft_mood_sticker, make_nft_floor_battle, make_nft_meme_pack (CoinGecko collection ids like pudgy-penguins; find ids with search_assets).
- Custom: compose_sticker (shapes, finishes, palettes, doodles, data blocks); render_sticker renders any StickerSpec; get_sticker_catalog lists every option.
- Sharing: every make_* result includes live render URLs for png/gif/webp/awebp/svg (they always show current prices) and a share page. share_sticker creates a short /m/<id> link with an OG card.
- Formats: gif for chats and X, awebp/webp for Telegram and Discord stickers, png for stills, svg for vectors. 512px is the sticker standard.
- Results attach a small PNG preview so you can check the sticker. Set preview: false to save tokens.`;

export const GUIDE_MARKDOWN = `# SlapFace MCP guide

SlapFace is a crypto sticker studio. It turns live CoinGecko and GeckoTerminal data into die-cut
stickers, looping GIFs, Telegram/Discord packs, and share links that unfurl with OG cards.

## Pick a tool

| Goal | Tool |
| --- | --- |
| Hype a memecoin | \`make_raid_sticker\` (mood reacts to the 24h move) |
| Coin A vs coin B | \`make_flip_battle\` (winner + multiple needed to flip) |
| "Road to $1B" | \`make_mcap_milestone\` (optional \`target_usd\`) |
| A sticker pack for a community | \`make_raid_pack\` (memecoin, optional custom mascot) or \`make_nft_meme_pack\` |
| NFT floor reaction | \`make_nft_mood_sticker\` |
| NFT collection A vs B | \`make_nft_floor_battle\` |
| Anything custom | \`compose_sticker\` → tweak with \`include_spec\` → \`render_sticker\` |
| Post it | \`share_sticker\` (short link + OG card) |
| Bot commands | \`try_bot_command\`, \`get_bot_links\` |

## Inputs
- Memecoins: \`$PEPE\`, \`pepe\`, \`dogwifcoin\`, a raw Solana/EVM contract address, or \`network:address\`.
  \`lookup_memecoin\` returns the canonical \`slug\`. Use it for stable links.
- NFTs: CoinGecko collection ids (\`pudgy-penguins\`, \`bored-ape-yacht-club\`, \`cryptopunks\`, \`mad-lads\`).
  Find them with \`search_assets\`.

## Outputs
- \`image.url\`: the sticker in the requested format and size.
- \`formats\`: the same sticker as png / gif / webp / awebp / svg. These are live GET URLs, so they
  re-render with fresh prices and are safe to embed in posts, docs or chat messages.
- \`sharePage\`: a landing page with a 1200×630 OG card that opens the sticker in the studio.
- A PNG preview image is attached unless \`preview: false\`.

## Formats
- \`gif\`: loops everywhere (X, Telegram, Discord, Slack).
- \`awebp\`: animated WebP for Telegram/Discord stickers.
- \`webp\`: still Telegram sticker.
- \`png\`: transparent still.
- \`svg\`: self-contained vector with the artwork inlined.
- Animation style comes from the spec's \`shell.animation\`: bounce, laser, wobble or holo-shine.

## StickerSpec (for render_sticker / share_sticker)
Get a valid spec from any make_* tool with \`include_spec: true\`, from a starter recipe at
\`slapface://recipes/{id}\`, or from \`compose_sticker\`. A spec has these parts:
- \`title\`
- \`sources\`: data bindings such as \`{ sourceId: "coin:pepe", kind: "coin", id: "pepe", vsCurrency: "usd" }\`
  or \`{ sourceId: "nft:pudgy-penguins", kind: "nft", id: "pudgy-penguins" }\`
- \`shell\`: shape, finish, palette, borderWidth, animation
- \`layers\`: asset-image, identity, price, delta, sparkline, stats, mcap-milestone, trending-strip,
  caption, stamp, doodle. Each layer references a sourceId.
Edit captions, stamps, doodles, palette or animation, then render or share. The server validates the spec
and returns field-level errors.
`;
