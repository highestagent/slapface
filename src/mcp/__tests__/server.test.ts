import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { afterEach, describe, expect, it } from 'vitest';
import { createLocalFileSink } from '../files.js';
import {
  PNG_SIGNATURE,
  SOLANA_CA,
  TEST_BASE_URL,
  TINY_PNG_DATA_URI,
  connectMcp,
  parseToolResult,
  resourceText,
  startsWith,
  type McpHarness,
} from './fixtures.js';

const EXPECTED_TOOLS = [
  'search_assets',
  'get_trending',
  'list_memecoins',
  'lookup_memecoin',
  'get_nft_collection',
  'make_raid_sticker',
  'make_flip_battle',
  'make_mcap_milestone',
  'make_raid_pack',
  'make_nft_mood_sticker',
  'make_nft_floor_battle',
  'make_nft_meme_pack',
  'compose_sticker',
  'render_sticker',
  'get_sticker_catalog',
  'share_sticker',
  'try_bot_command',
  'get_bot_links',
];

let harness: McpHarness | undefined;

async function connect(options?: Parameters<typeof connectMcp>[0]) {
  harness = await connectMcp(options);
  return harness;
}

afterEach(async () => {
  await harness?.close();
  harness = undefined;
});

const call = async (name: string, args: Record<string, unknown> = {}) =>
  parseToolResult(await harness!.mcp.callTool({ name, arguments: args }));

const decode = (b64: string) => new Uint8Array(Buffer.from(b64, 'base64'));

describe('SlapFace MCP server: discovery surface', () => {
  it('lists every tool with titles, descriptions and annotations', async () => {
    const { mcp } = await connect();
    const { tools } = await mcp.listTools();

    expect(tools.map((t) => t.name)).toEqual(EXPECTED_TOOLS);
    for (const tool of tools) {
      expect(tool.description?.length, tool.name).toBeGreaterThan(40);
      expect(tool.title, tool.name).toBeTruthy();
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.annotations?.openWorldHint !== undefined, tool.name).toBe(true);
    }
    expect(mcp.getInstructions()).toContain('make_raid_sticker');
    expect(mcp.getServerVersion()?.name).toBe('slapface');
  });

  it('hides local-only params unless the server has filesystem access', async () => {
    const remote = await connect();
    const remoteTools = (await remote.mcp.listTools()).tools;
    const raid = remoteTools.find((t) => t.name === 'make_raid_sticker')!;
    const pack = remoteTools.find((t) => t.name === 'make_raid_pack')!;
    expect(raid.inputSchema.properties).not.toHaveProperty('save_to');
    expect(pack.inputSchema.properties).not.toHaveProperty('mascot_path');
    expect(pack.inputSchema.properties).toHaveProperty('mascot_image');
    expect(raid.annotations?.readOnlyHint).toBe(true);
    await remote.close();

    const local = await connect({ files: createLocalFileSink({ cwd: os.tmpdir() }) });
    const localTools = (await local.mcp.listTools()).tools;
    expect(
      localTools.find((t) => t.name === 'make_raid_sticker')!.inputSchema.properties,
    ).toHaveProperty('save_to');
    expect(
      localTools.find((t) => t.name === 'make_raid_pack')!.inputSchema.properties,
    ).toHaveProperty('mascot_path');
  });

  it('serves the guide, catalog and recipe resources', async () => {
    const { mcp } = await connect();

    const { resources } = await mcp.listResources();
    const uris = resources.map((r) => r.uri);
    expect(uris).toEqual(expect.arrayContaining(['slapface://guide', 'slapface://catalog']));
    expect(uris.some((u) => u.startsWith('slapface://recipes/'))).toBe(true);

    const { resourceTemplates } = await mcp.listResourceTemplates();
    expect(resourceTemplates[0]?.uriTemplate).toBe('slapface://recipes/{id}');

    const guide = await mcp.readResource({ uri: 'slapface://guide' });
    expect(resourceText(guide)).toContain('# SlapFace MCP guide');

    const catalog = JSON.parse(resourceText(await mcp.readResource({ uri: 'slapface://catalog' })));
    expect(catalog.shapes).toContain('freeform');
    expect(catalog.finishes).toContain('holo');

    const recipeUri = uris.find((u) => u.startsWith('slapface://recipes/'))!;
    const recipe = JSON.parse(resourceText(await mcp.readResource({ uri: recipeUri })));
    expect(recipe.layers.length).toBeGreaterThan(0);
  });

  it('offers workflow prompts', async () => {
    const { mcp } = await connect();
    const { prompts } = await mcp.listPrompts();
    expect(prompts.map((p) => p.name)).toEqual(['raid_kit', 'flippening', 'nft_floor_report']);

    const prompt = await mcp.getPrompt({ name: 'raid_kit', arguments: { token: '$BONK' } });
    const message = prompt.messages[0]?.content;
    expect(message && 'text' in message ? message.text : '').toContain('raid kit for $BONK');
  });
});

describe('SlapFace MCP server: market tools', () => {
  it('searches assets, reads trending and the memecoin leaderboard', async () => {
    await connect();

    const search = await call('search_assets', { query: 'pudgy', limit: 3 });
    expect(search.body.nfts[0].id).toBe('pudgy-penguins');

    const trending = await call('get_trending');
    expect(trending.body.coins[0].id).toBe('pepe');

    const memes = await call('list_memecoins', { limit: 2 });
    expect(memes.body.coins.map((c: { slug: string }) => c.slug)).toEqual(['pepe', 'dogwifcoin']);
    expect(memes.body.coins[0].ticker).toBe('$PEPE');
  });

  it('looks up memecoins by contract address with ready-made sticker links', async () => {
    await connect();
    const res = await call('lookup_memecoin', { query: SOLANA_CA });

    expect(res.body.token.slug).toBe(`solana:${SOLANA_CA}`);
    expect(res.body.milestone.targetLabel).toBe('$100M');
    expect(res.headline).toContain('$WIF');
    expect(res.body.stickers.raidGif).toBe(
      `${TEST_BASE_URL}/api/v1/stickers/raid/solana%3A${SOLANA_CA}?format=gif`,
    );
    expect(res.body.sharePage).toBe(`${TEST_BASE_URL}/coin/solana%3A${SOLANA_CA}`);
  });

  it('reads NFT collection stats', async () => {
    await connect();
    const res = await call('get_nft_collection', { collection: 'pudgy-penguins' });
    expect(res.body.nft.floorPriceUsd).toBe(39160);
    expect(res.body.stickers.memePackZip).toContain(
      '/api/v1/stickers/meme-pack/pudgy-penguins?download=zip',
    );
  });
});

describe('SlapFace MCP server: sticker tools', () => {
  it('makes a raid GIF with live URLs for every format and a PNG preview', async () => {
    await connect();
    const res = await call('make_raid_sticker', { token: '$PEPE', format: 'gif', size: 320 });

    expect(res.isError).toBe(false);
    expect(res.headline).toMatch(/\$PEPE — .+ \(\+18\.4% 24h\)/);
    expect(res.body.mood.tier).toBe('mega-pump');
    expect(res.body.image).toEqual({
      format: 'gif',
      size: 320,
      url: `${TEST_BASE_URL}/api/v1/stickers/raid/pepe?format=gif&size=320`,
    });
    expect(Object.keys(res.body.formats)).toEqual(['png', 'gif', 'webp', 'awebp', 'svg']);
    expect(res.body.sharePage).toBe(`${TEST_BASE_URL}/coin/pepe`);
    expect(res.body.spec).toBeUndefined();
    expect(res.images).toHaveLength(1);
    expect(res.images[0]!.mimeType).toBe('image/png');
    expect(startsWith(decode(res.images[0]!.data), PNG_SIGNATURE)).toBe(true);
  });

  it('makes flip battles and mcap milestones (preview off, spec on)', async () => {
    await connect();

    const flip = await call('make_flip_battle', { a: 'pepe', b: 'wif', preview: false });
    expect(flip.body.winner).toBe('left');
    expect(flip.body.right.slug).toBe('dogwifcoin');
    expect(flip.body.sharePage).toBe(`${TEST_BASE_URL}/flip/pepe/dogwifcoin`);
    expect(flip.images).toHaveLength(0);

    const mcap = await call('make_mcap_milestone', {
      token: 'pepe',
      target_usd: 10_000_000_000,
      include_spec: true,
      preview: false,
    });
    expect(mcap.headline).toContain('$10B (75% there');
    expect(mcap.body.image.url).toContain('target=10000000000');
    expect(mcap.body.spec.sources[0].sourceId).toBe('coin:pepe');
  });

  it('builds raid packs: zip URL by default, embedded zip with a custom mascot', async () => {
    await connect();

    const plain = await call('make_raid_pack', { token: 'pepe' });
    expect(plain.body.count).toBe(6);
    expect(plain.body.stickers).toHaveLength(6);
    expect(plain.body.zipUrl).toBe(
      `${TEST_BASE_URL}/api/v1/stickers/raid-pack/pepe?download=zip&format=webp&size=512`,
    );
    expect(plain.images).toHaveLength(1);

    const mascot = await call('make_raid_pack', {
      token: SOLANA_CA,
      mascot_image: TINY_PNG_DATA_URI,
      pack_format: 'png',
      size: 128,
      preview: false,
    });
    expect(mascot.headline).toContain('custom mascot');
    expect(mascot.body.zipUrl).toBeUndefined();
    const zip = mascot.resources.find((r) => r.mimeType === 'application/zip')!;
    expect(zip.uri).toBe('slapface://packs/wif-raid-pack.zip');
    const files = Object.keys(unzipSync(decode(zip.blob!)));
    expect(files.filter((f) => f.endsWith('.png'))).toHaveLength(6);
  });

  it('makes NFT mood stickers, floor battles and meme packs', async () => {
    await connect();

    const mood = await call('make_nft_mood_sticker', {
      collection: 'pudgy-penguins',
      format: 'awebp',
    });
    expect(mood.body.collection.name).toBe('Pudgy Penguins');
    expect(mood.body.image.url).toContain('/api/v1/stickers/auto-mood/pudgy-penguins?format=awebp');
    expect(mood.body.sharePage).toBe(`${TEST_BASE_URL}/nft/pudgy-penguins`);

    const battle = await call('make_nft_floor_battle', {
      a: 'pudgy-penguins',
      b: 'bored-ape-yacht-club',
      preview: false,
    });
    expect(battle.body.winner).toBe('left');
    expect(battle.body.sharePage).toBe(`${TEST_BASE_URL}/vs/pudgy-penguins/bored-ape-yacht-club`);

    const pack = await call('make_nft_meme_pack', { collection: 'pudgy-penguins', preview: false });
    expect(pack.body.count).toBe(6);
    expect(pack.body.zipUrl).toContain('/api/v1/stickers/meme-pack/pudgy-penguins?download=zip');
  });

  it('composes custom stickers with styles, doodles and blocks', async () => {
    await connect();
    const res = await call('compose_sticker', {
      coin: 'pepe',
      shape: 'freeform',
      finish: 'holo',
      palette: 'bubblegum',
      doodles: ['laser-eyes', 'crown'],
      blocks: ['image', 'price', 'delta'],
      caption: 'PEPE SZN',
      stamp: 'WAGMI',
      format: 'webp',
      include_spec: true,
    });

    expect(res.isError).toBe(false);
    expect(res.headline).toContain('freeform · holo');
    const url = new URL(res.body.image.url);
    expect(url.pathname).toBe('/api/v1/stickers/quick');
    expect(url.searchParams.get('doodle')).toBe('laser-eyes,crown');
    expect(url.searchParams.get('blocks')).toBe('image,price,delta');
    expect(url.searchParams.get('format')).toBe('webp');
    expect(res.body.spec.shell.finish).toBe('holo');
    expect(res.images).toHaveLength(1);
  });

  it('renders sticker references and edited specs, inline or as SVG', async () => {
    await connect();

    const png = await call('render_sticker', {
      sticker: { kind: 'floor_battle', a: 'pudgy-penguins', b: 'bored-ape-yacht-club' },
      size: 256,
    });
    expect(png.body.contentType).toBe('image/png');
    expect(png.body.sharePage).toBe(`${TEST_BASE_URL}/vs/pudgy-penguins/bored-ape-yacht-club`);
    expect(startsWith(decode(png.images[0]!.data), PNG_SIGNATURE)).toBe(true);

    const { body } = await call('make_raid_sticker', {
      token: 'pepe',
      include_spec: true,
      preview: false,
    });
    const edited = {
      ...body.spec,
      title: 'Edited raid',
      shell: { ...body.spec.shell, palette: 'bubblegum' },
    };
    const svg = await call('render_sticker', { spec: edited, format: 'svg' });
    expect(svg.body.title).toBe('Edited raid');
    expect(svg.resources[0]!.mimeType).toBe('image/svg+xml');
    expect(svg.resources[0]!.text).toMatch(/^<svg/);

    const gif = await call('render_sticker', {
      sticker: { kind: 'raid', token: 'pepe' },
      format: 'gif',
      size: 128,
    });
    expect(gif.images[0]!.mimeType).toBe('image/gif');

    const neither = await call('render_sticker', {});
    expect(neither.isError).toBe(true);
    expect(neither.texts[0]).toContain('exactly one of');
  });

  it('lists the catalog', async () => {
    await connect();
    const res = await call('get_sticker_catalog');
    expect(res.body.animations.map((a: { id: string }) => a.id)).toContain('holo-shine');
    expect(res.body.blocks).toContain('sparkline');
    expect(res.body.recipes[0]).not.toHaveProperty('spec');
  });
});

describe('SlapFace MCP server: sharing & bots', () => {
  it('creates share links from sticker references, deduplicated by content', async () => {
    await connect();

    const first = await call('share_sticker', { sticker: { kind: 'flip', a: 'pepe', b: 'wif' } });
    expect(first.headline).toMatch(new RegExp(`^🔗 ${TEST_BASE_URL}/m/`));
    expect(first.body.ogImageUrl).toMatch(/\/api\/v1\/shares\/.+\/og\.png$/);
    expect(first.body.ttlDays).toBe(14);
    expect(first.body.livePage).toBe(`${TEST_BASE_URL}/flip/pepe/dogwifcoin`);

    const again = await call('share_sticker', { sticker: { kind: 'flip', a: 'pepe', b: 'wif' } });
    expect(again.body.url).toBe(first.body.url);

    const recipe = await call('share_sticker', {
      sticker: { kind: 'recipe', id: 'btc-moon-pack' },
    });
    expect(recipe.body.url).toContain('/m/');
  });

  it('returns actionable errors for invalid specs and unknown assets', async () => {
    await connect();

    const invalid = await call('share_sticker', { spec: { title: 'nope' } });
    expect(invalid.isError).toBe(true);
    expect(invalid.texts[0]).toContain('VALIDATION_ERROR (400)');
    expect(invalid.texts[0]).toContain('Hint:');

    const missing = await call('make_nft_mood_sticker', { collection: 'not-a-collection' });
    expect(missing.isError).toBe(true);
    expect(missing.texts[0]).toMatch(/\(404\)/);
    expect(missing.texts[0]).toContain('search_assets');
  });

  it('dry-runs bot commands with absolute links and a preview', async () => {
    await connect();
    const res = await call('try_bot_command', { command: '/raid pepe gif' });

    expect(res.body.kind).toBe('raid');
    expect(res.body.imageUrl).toBe(
      `${TEST_BASE_URL}/api/v1/stickers/raid/pepe?format=gif&size=320`,
    );
    expect(res.body.remixUrl).toBe(`${TEST_BASE_URL}/coin/pepe`);
    expect(res.images[0]!.mimeType).toBe('image/png');

    const pack = await call('try_bot_command', { command: '/pack pudgy-penguins', preview: false });
    expect(pack.body.downloadUrl).toBe(
      `${TEST_BASE_URL}/api/v1/stickers/meme-pack/pudgy-penguins?download=zip&format=webp`,
    );
  });

  it('lists bot install links and commands', async () => {
    await connect();
    const res = await call('get_bot_links');
    expect(res.body.telegram.commands.length).toBeGreaterThan(3);
    expect(
      res.body.discord.commands.find((c: { command: string }) => c.command.startsWith('/flip')),
    ).toBeTruthy();
  });
});

describe('SlapFace MCP server: local files (stdio mode)', () => {
  it('saves renders and packs to disk and reads mascots from a path', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'slapface-mcp-'));
    await connect({ files: createLocalFileSink({ cwd: dir }) });

    const sticker = await call('make_raid_sticker', {
      token: 'pepe',
      size: 128,
      preview: false,
      save_to: 'out/pepe.png',
    });
    expect(sticker.body.savedTo).toBe(path.join(dir, 'out/pepe.png'));
    expect(startsWith(new Uint8Array(await readFile(sticker.body.savedTo)), PNG_SIGNATURE)).toBe(
      true,
    );

    await writeFile(
      path.join(dir, 'mascot.png'),
      Buffer.from(TINY_PNG_DATA_URI.split(',')[1]!, 'base64'),
    );
    const pack = await call('make_raid_pack', {
      token: 'pepe',
      mascot_path: 'mascot.png',
      pack_format: 'svg',
      size: 128,
      preview: false,
      save_to: 'packs/pepe.zip',
    });
    expect(pack.headline).toContain('custom mascot');
    expect(pack.resources).toHaveLength(0);
    const zip = unzipSync(new Uint8Array(await readFile(pack.body.savedTo)));
    expect(Object.keys(zip).filter((f) => f.endsWith('.svg'))).toHaveLength(6);
  });
});
