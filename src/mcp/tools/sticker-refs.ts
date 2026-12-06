/**
 * Sticker references: a compact way for agents to point at a live sticker
 * (`{ kind: 'flip', a: 'pepe', b: 'wif' }`) instead of carrying a full StickerSpec around.
 * The server regenerates the spec from live market data when it is rendered or shared.
 */
import { z } from 'zod';
import { memecoinSlug, type SlapFaceClient, type StickerSpec } from '../api/index.js';
import { memecoinQueryField, nftCollectionField } from './schemas.js';

export const stickerRefSchema = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('raid'), token: memecoinQueryField }),
    z.object({ kind: z.literal('flip'), a: memecoinQueryField, b: memecoinQueryField }),
    z.object({
      kind: z.literal('mcap'),
      token: memecoinQueryField,
      target_usd: z.number().positive().optional(),
    }),
    z.object({ kind: z.literal('nft_mood'), collection: nftCollectionField }),
    z.object({ kind: z.literal('floor_battle'), a: nftCollectionField, b: nftCollectionField }),
    z.object({
      kind: z.literal('recipe'),
      id: z.string().min(1).describe('Starter recipe id from get_sticker_catalog.'),
    }),
  ])
  .describe(
    'A live sticker to regenerate from current market data: raid | flip | mcap | nft_mood | floor_battle | recipe.',
  );

export type StickerRef = z.infer<typeof stickerRefSchema>;

export interface ResolvedStickerRef {
  title: string;
  spec: StickerSpec;
  /** Share page for this sticker family, when one exists. */
  pageUrl?: string;
}

export async function resolveStickerRef(
  client: SlapFaceClient,
  ref: StickerRef,
): Promise<ResolvedStickerRef> {
  const { links } = client;
  switch (ref.kind) {
    case 'raid': {
      const res = await client.raidSticker(ref.token);
      return {
        title: res.spec.title,
        spec: res.spec,
        pageUrl: links.coinPage(memecoinSlug(res.token)),
      };
    }
    case 'flip': {
      const res = await client.flipBattle(ref.a, ref.b);
      return {
        title: res.spec.title,
        spec: res.spec,
        pageUrl: links.flipPage(memecoinSlug(res.leftToken), memecoinSlug(res.rightToken)),
      };
    }
    case 'mcap': {
      const res = await client.mcapMilestone(ref.token, ref.target_usd);
      return {
        title: res.spec.title,
        spec: res.spec,
        pageUrl: links.coinPage(memecoinSlug(res.token)),
      };
    }
    case 'nft_mood': {
      const res = await client.autoMood(ref.collection);
      return { title: res.spec.title, spec: res.spec, pageUrl: links.nftPage(res.nft.id) };
    }
    case 'floor_battle': {
      const res = await client.floorBattle(ref.a, ref.b);
      return {
        title: res.spec.title,
        spec: res.spec,
        pageUrl: links.vsPage(res.left.id, res.right.id),
      };
    }
    case 'recipe': {
      const { recipes } = await client.presets();
      const recipe = recipes.find((r) => r.id === ref.id);
      if (!recipe) {
        throw new Error(
          `Unknown recipe "${ref.id}". Available: ${recipes.map((r) => r.id).join(', ')}`,
        );
      }
      return { title: recipe.name, spec: recipe.spec };
    }
  }
}
