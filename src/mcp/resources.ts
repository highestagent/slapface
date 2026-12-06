/** Read-only MCP resources: the usage guide, the style catalog, and starter recipe specs. */
import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolModule } from './context.js';
import { GUIDE_MARKDOWN } from './guide.js';
import { loadCatalog } from './tools/studio.js';

export const registerResources: ToolModule = (server, ctx) => {
  const { client } = ctx;

  server.registerResource(
    'guide',
    'slapface://guide',
    {
      title: 'SlapFace MCP guide',
      description: 'Which tool to use, input formats, output URLs, and the StickerSpec shape.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: 'text/markdown', text: GUIDE_MARKDOWN }],
    }),
  );

  server.registerResource(
    'catalog',
    'slapface://catalog',
    {
      title: 'Sticker style catalog',
      description:
        'Shapes, finishes, palettes, animations, doodles, data blocks, recipes and hot matchups.',
      mimeType: 'application/json',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(await loadCatalog(client), null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    'recipe',
    new ResourceTemplate('slapface://recipes/{id}', {
      list: async () => {
        const { recipes } = await client.presets();
        return {
          resources: recipes.map((r) => ({
            uri: `slapface://recipes/${r.id}`,
            name: r.id,
            title: r.name,
            description: r.tagline,
            mimeType: 'application/json',
          })),
        };
      },
    }),
    {
      title: 'Starter recipe spec',
      description:
        'A complete, valid StickerSpec to remix and pass to render_sticker or share_sticker.',
      mimeType: 'application/json',
    },
    async (uri, { id }) => {
      const { recipes } = await client.presets();
      const recipe = recipes.find((r) => r.id === String(id));
      if (!recipe) throw new Error(`Unknown recipe "${String(id)}"`);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(recipe.spec, null, 2),
          },
        ],
      };
    },
  );
};
