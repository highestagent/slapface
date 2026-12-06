/** Ready-made multi-step workflows clients can surface as slash commands. */
import { z } from 'zod';
import type { ToolModule } from './context.js';

const userMessage = (text: string) => ({
  messages: [{ role: 'user' as const, content: { type: 'text' as const, text } }],
});

export const registerPrompts: ToolModule = (server) => {
  server.registerPrompt(
    'raid_kit',
    {
      title: 'Memecoin raid kit',
      description:
        'Everything a community needs to raid for a memecoin: GIF, milestone, pack, link and post copy.',
      argsSchema: { token: z.string().describe('Ticker, CoinGecko id, or contract address') },
    },
    ({ token }) =>
      userMessage(
        `Build a SlapFace raid kit for ${token}:
1. lookup_memecoin to get the canonical slug and live numbers.
2. make_raid_sticker with format "gif".
3. make_mcap_milestone (png).
4. make_raid_pack (webp zip).
5. share_sticker with { "kind": "raid", "token": <slug> }.
6. Write one punchy X post (max 280 chars) using the real 24h move and the share link.
Finish with a short list of every link (GIF, milestone, pack zip, share link).`,
      ),
  );

  server.registerPrompt(
    'flippening',
    {
      title: 'Flippening battle',
      description: 'Pit two memecoins against each other and package the result for posting.',
      argsSchema: { a: z.string(), b: z.string() },
    },
    ({ a, b }) =>
      userMessage(
        `Run a SlapFace flippening battle: ${a} vs ${b}.
1. make_flip_battle with format "gif".
2. share_sticker with { "kind": "flip", "a": "${a}", "b": "${b}" }.
3. Summarize who is winning on 24h and the multiple needed to flip, then write a short trash-talk post with the share link.`,
      ),
  );

  server.registerPrompt(
    'nft_floor_report',
    {
      title: 'NFT floor report',
      description: 'A floor-price check-in for an NFT collection with a reaction sticker.',
      argsSchema: { collection: z.string().describe('CoinGecko NFT collection id or name') },
    },
    ({ collection }) =>
      userMessage(
        `Write a SlapFace floor report for ${collection}:
1. If it is not an exact CoinGecko id, use search_assets to find it.
2. get_nft_collection for floor, 24h/7d change, volume and holders.
3. make_nft_mood_sticker with format "gif".
4. Write a 3-line report in the collection's community voice, with the sticker GIF link and share page.`,
      ),
  );
};
