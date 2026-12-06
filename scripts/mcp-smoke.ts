/**
 * Smoke-tests the SlapFace MCP against a real API with read-only tools.
 *
 *   npm run mcp:smoke                                   # hosted API, tsx entry
 *   SLAPFACE_API_URL=http://localhost:3001 npm run mcp:smoke -- --built
 *   npm run mcp:smoke -- --remote https://slapface.vercel.app/mcp
 *
 * `--built` spawns dist/mcp/stdio.js (run `npm run build:mcp` first); `--remote <url>`
 * connects to a hosted Streamable HTTP endpoint instead of spawning a process.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  StdioClientTransport,
  getDefaultEnvironment,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const remoteIdx = args.indexOf('--remote');
const remoteUrl = remoteIdx >= 0 ? args[remoteIdx + 1] : undefined;
const useBuilt = args.includes('--built');

function createTransport(): Transport {
  if (remoteUrl) return new StreamableHTTPClientTransport(new URL(remoteUrl));
  const entry = useBuilt
    ? [path.join(root, 'dist/mcp/stdio.js')]
    : [path.join(root, 'node_modules/tsx/dist/cli.mjs'), path.join(root, 'src/mcp/stdio.ts')];
  return new StdioClientTransport({
    command: process.execPath,
    args: entry,
    env: {
      ...getDefaultEnvironment(),
      ...(process.env.SLAPFACE_API_URL ? { SLAPFACE_API_URL: process.env.SLAPFACE_API_URL } : {}),
      SLAPFACE_PREVIEW_SIZE: '128',
    },
    stderr: 'inherit',
  });
}

type Content = Array<{ type: string; text?: string; mimeType?: string }>;

function summarize(content: Content) {
  return content
    .map((c) => {
      if (c.type === 'text') return c.text!.startsWith('{') ? `json(${c.text!.length}b)` : c.text;
      return `${c.type}(${c.mimeType ?? ''})`;
    })
    .join(' | ');
}

async function main() {
  const client = new Client({ name: 'slapface-smoke', version: '1.0.0' });
  await client.connect(createTransport());
  const { tools } = await client.listTools();
  console.log(`✓ connected · ${tools.length} tools · ${client.getServerVersion()?.name}`);

  const checks: Array<[string, Record<string, unknown>]> = [
    ['lookup_memecoin', { query: '$WIF' }],
    ['make_raid_sticker', { token: 'pepe', format: 'gif', size: 256 }],
    ['make_flip_battle', { a: 'pepe', b: 'bonk', preview: false }],
    ['make_nft_mood_sticker', { collection: 'pudgy-penguins' }],
    ['compose_sticker', { coin: 'bitcoin', finish: 'holo', doodles: ['laser-eyes'] }],
    ['try_bot_command', { command: '/mcap bonk', preview: false }],
  ];

  let failures = 0;
  for (const [name, input] of checks) {
    const started = Date.now();
    const res = await client.callTool({ name, arguments: input });
    const ms = Date.now() - started;
    const line = summarize(res.content as Content);
    if (res.isError) failures++;
    console.log(`${res.isError ? '✗' : '✓'} ${name} (${ms}ms) ${line}`);
  }

  await client.close();
  if (failures) {
    console.error(`${failures} tool call(s) failed`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
