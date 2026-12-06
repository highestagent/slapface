/**
 * End-to-end: spawns the real stdio entry (`src/mcp/stdio.ts` via tsx) as a child process,
 * points it at an HTTP server running the in-process API (mocked upstream), and drives it
 * with the MCP SDK's stdio client — exactly how Claude Desktop / Claude Code launch it.
 */
import { mkdtemp, readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { serve, type ServerType } from '@hono/node-server';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  StdioClientTransport,
  getDefaultEnvironment,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  GIF_SIGNATURE,
  SOLANA_CA,
  createTestApi,
  parseToolResult,
  startsWith,
} from './fixtures.js';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const TSX_CLI = path.join(ROOT, 'node_modules/tsx/dist/cli.mjs');

let httpServer: ServerType;
let apiUrl: string;
let outputDir: string;
let mcp: Client;
let stderr = '';

beforeAll(async () => {
  const { app } = createTestApi();
  await new Promise<void>((resolve) => {
    httpServer = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' }, () => resolve());
  });
  apiUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  outputDir = await mkdtemp(path.join(os.tmpdir(), 'slapface-mcp-e2e-'));

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [TSX_CLI, path.join(ROOT, 'src/mcp/stdio.ts')],
    cwd: ROOT,
    env: {
      ...getDefaultEnvironment(),
      SLAPFACE_API_URL: apiUrl,
      SLAPFACE_OUTPUT_DIR: outputDir,
      SLAPFACE_PREVIEW_SIZE: '128',
    },
    stderr: 'pipe',
  });
  transport.stderr?.on('data', (chunk) => (stderr += String(chunk)));
  mcp = new Client({ name: 'slapface-e2e', version: '1.0.0' });
  await mcp.connect(transport);
}, 30_000);

afterAll(async () => {
  await mcp?.close();
  await new Promise((resolve) => httpServer?.close(resolve));
});

describe('stdio MCP server (spawned process)', () => {
  it('starts, logs to stderr only, and exposes local-file params', async () => {
    const { tools } = await mcp.listTools();
    expect(tools).toHaveLength(18);
    const raid = tools.find((t) => t.name === 'make_raid_sticker')!;
    expect(raid.inputSchema.properties).toHaveProperty('save_to');
    expect(stderr).toContain(`SlapFace MCP ready · API ${apiUrl}`);
  });

  it('resolves contract addresses over real HTTP', async () => {
    const res = parseToolResult(
      await mcp.callTool({ name: 'lookup_memecoin', arguments: { query: SOLANA_CA } }),
    );
    expect(res.isError).toBe(false);
    expect(res.body.token.slug).toBe(`solana:${SOLANA_CA}`);
    expect(res.body.sharePage).toBe(`${apiUrl}/coin/solana%3A${SOLANA_CA}`);
  });

  it('renders a GIF to disk and attaches a PNG preview', async () => {
    const res = parseToolResult(
      await mcp.callTool({
        name: 'make_raid_sticker',
        arguments: { token: 'pepe', format: 'gif', size: 128, save_to: 'stickers/pepe.gif' },
      }),
    );
    expect(res.isError).toBe(false);
    expect(res.body.savedTo).toBe(path.join(outputDir, 'stickers/pepe.gif'));
    expect(startsWith(new Uint8Array(await readFile(res.body.savedTo)), GIF_SIGNATURE)).toBe(true);
    expect(res.images[0]?.mimeType).toBe('image/png');
  });
});
