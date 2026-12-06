/** NFT meme engine: floor-reactive mood stickers, floor battles, and 6-sticker meme packs. */
import type { ResolvedNftData } from '../api/index.js';
import type { ToolModule } from '../context.js';
import {
  json,
  pct,
  previewSizeOf,
  safely,
  saveOutput,
  specPreview,
  stickerResult,
  text,
  withLocalFields,
} from './results.js';
import {
  formatField,
  includeSpecField,
  nftCollectionField,
  packFormatField,
  previewField,
  saveToField,
  sizeField,
} from './schemas.js';

const LOCAL_ONLY = ['save_to'] as const;

export function summarizeNft(nft: ResolvedNftData) {
  return {
    id: nft.id,
    name: nft.name,
    symbol: nft.symbol,
    platform: nft.platform,
    floorNative: nft.floorPriceNative,
    nativeCurrency: nft.nativeCurrencySymbol,
    floorUsd: nft.floorPriceUsd,
    floorChange24h: nft.floorChange24hUsd,
    floorChange7d: nft.floorChange7dUsd,
    marketCapUsd: nft.marketCapUsd,
    volume24hUsd: nft.volume24hUsd,
    holders: nft.uniqueAddresses,
  };
}

export const registerNftTools: ToolModule = (server, ctx) => {
  const { client } = ctx;
  const { links } = client;
  const annotations = { readOnlyHint: !ctx.files, openWorldHint: true } as const;

  server.registerTool(
    'make_nft_mood_sticker',
    {
      title: 'NFT auto-mood sticker',
      description:
        'Sticker for an NFT collection whose mood, caption and doodles react to the live 24h floor move (laser eyes on a pump, tears on a dump).',
      inputSchema: withLocalFields(
        ctx,
        {
          collection: nftCollectionField,
          format: formatField,
          size: sizeField,
          preview: previewField,
          include_spec: includeSpecField,
          save_to: saveToField,
        },
        LOCAL_ONLY,
      ),
      annotations,
    },
    safely(async ({ collection, format, size, preview, include_spec, save_to }) => {
      const res = await client.autoMood(collection);
      const nft = summarizeNft(res.nft);
      return stickerResult(
        ctx,
        {
          headline: `${res.mood.emoji} ${nft.name} — ${res.mood.label} (floor ${pct(res.change24h)} 24h)`,
          data: {
            collection: nft,
            mood: { tier: res.mood.tier, label: res.mood.label, headline: res.mood.headline },
          },
          format,
          size,
          formats: links.autoMoodFormats(nft.id, { size }),
          previewUrl: links.autoMood(nft.id, 'png', { size: previewSizeOf(ctx) }),
          pageUrl: links.nftPage(nft.id),
          spec: include_spec ? res.spec : undefined,
        },
        { preview, saveTo: save_to },
      );
    }),
  );

  server.registerTool(
    'make_nft_floor_battle',
    {
      title: 'NFT floor battle',
      description:
        'VS sticker pitting two NFT collections against each other on live 24h floor performance (e.g. Pudgy Penguins vs BAYC).',
      inputSchema: withLocalFields(
        ctx,
        {
          a: nftCollectionField,
          b: nftCollectionField,
          format: formatField,
          size: sizeField,
          preview: previewField,
          include_spec: includeSpecField,
          save_to: saveToField,
        },
        LOCAL_ONLY,
      ),
      annotations,
    },
    safely(async ({ a, b, format, size, preview, include_spec, save_to }) => {
      const res = await client.floorBattle(a, b);
      const left = summarizeNft(res.left);
      const right = summarizeNft(res.right);
      return stickerResult(
        ctx,
        {
          headline: `⚔️ ${left.name} vs ${right.name} — ${res.headline}`,
          data: {
            winner: res.winner,
            headline: res.headline,
            margin24h: res.margin24h,
            left,
            right,
          },
          format,
          size,
          formats: links.floorBattleFormats(left.id, right.id, { size }),
          previewUrl: links.floorBattle(left.id, right.id, 'png', { size: previewSizeOf(ctx) }),
          pageUrl: links.vsPage(left.id, right.id),
          spec: include_spec ? res.spec : undefined,
        },
        { preview, saveTo: save_to },
      );
    }),
  );

  server.registerTool(
    'make_nft_meme_pack',
    {
      title: 'NFT meme sticker pack',
      description:
        'Six reaction stickers for an NFT collection (GM, WAGMI, floor-is-lava…) as a Telegram-ready zip.',
      inputSchema: withLocalFields(
        ctx,
        {
          collection: nftCollectionField,
          pack_format: packFormatField,
          size: sizeField,
          preview: previewField,
          include_spec: includeSpecField.describe('Return all six StickerSpecs.'),
          save_to: saveToField.describe('Local path to write the .zip pack to.'),
        },
        LOCAL_ONLY,
      ),
      annotations,
    },
    safely(async ({ collection, pack_format, size, preview, include_spec, save_to }) => {
      const res = await client.memePack(collection);
      const zipUrl = links.memePackZip(res.nft.id, pack_format, { size });
      const [savedTo, previewImage] = await Promise.all([
        saveOutput(ctx, save_to, async () => (await client.download(zipUrl)).bytes),
        preview ? specPreview(ctx, res.stickers[0]) : undefined,
      ]);
      return {
        content: [
          text(`✨ ${res.nft.name} meme pack — ${res.count} stickers`),
          json({
            collection: summarizeNft(res.nft),
            count: res.count,
            stickers: res.stickers.map((s) => s.title),
            zipUrl,
            ...(savedTo ? { savedTo } : {}),
            sharePage: links.nftPage(res.nft.id),
            ...(include_spec ? { specs: res.stickers } : {}),
          }),
          ...(previewImage ? [previewImage] : []),
        ],
      };
    }),
  );
};
