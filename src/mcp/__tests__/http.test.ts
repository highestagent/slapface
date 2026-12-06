import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMcpHttpRoutes } from '../http.js';
import { TEST_BASE_URL, createTestApi, parseToolResult } from './fixtures.js';

const MCP_URL = `${TEST_BASE_URL}/mcp`;

let mcp: Client | undefined;

afterEach(async () => {
  await mcp?.close();
  mcp = undefined;
});

/** Connects the SDK's Streamable HTTP client to the app's `/mcp` route without a network. */
async function connectHttp(headers: Record<string, string> = {}) {
  const api = createTestApi();
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
    requestInit: { headers },
    fetch: async (input, init) => api.app.request(String(input), init),
  });
  mcp = new Client({ name: 'slapface-http-test', version: '1.0.0' });
  await mcp.connect(transport);
  return { api, mcp };
}

describe('hosted MCP endpoint (/mcp)', () => {
  it('serves the full toolset over stateless Streamable HTTP, without local-file params', async () => {
    const { mcp } = await connectHttp();
    const { tools } = await mcp.listTools();
    expect(tools).toHaveLength(18);
    const raid = tools.find((t) => t.name === 'make_raid_sticker')!;
    expect(raid.inputSchema.properties).not.toHaveProperty('save_to');
    expect(mcp.getInstructions()).toContain('SlapFace');
  });

  it('runs tools in-process and returns links on the public origin', async () => {
    const { mcp } = await connectHttp();
    const res = parseToolResult(
      await mcp.callTool({ name: 'make_flip_battle', arguments: { a: 'pepe', b: 'wif' } }),
    );
    expect(res.isError).toBe(false);
    expect(res.body.image.url).toBe(
      `${TEST_BASE_URL}/api/v1/stickers/flip?a=pepe&b=dogwifcoin&format=png&size=512`,
    );
    expect(res.body.sharePage).toBe(`${TEST_BASE_URL}/flip/pepe/dogwifcoin`);
    expect(res.images[0]?.mimeType).toBe('image/png');

    const share = parseToolResult(
      await mcp.callTool({
        name: 'share_sticker',
        arguments: { sticker: { kind: 'raid', token: 'pepe' } },
      }),
    );
    expect(share.body.url).toMatch(new RegExp(`^${TEST_BASE_URL}/m/`));
  });

  it('reads resources and prompts over HTTP', async () => {
    const { mcp } = await connectHttp();
    const guide = await mcp.readResource({ uri: 'slapface://guide' });
    expect(guide.contents).toHaveLength(1);
    const { prompts } = await mcp.listPrompts();
    expect(prompts.map((p) => p.name)).toContain('raid_kit');
  });

  it('describes itself to browsers and rejects SSE/session methods', async () => {
    const { app } = createTestApi();

    const info = await app.request('/mcp', { headers: { accept: 'text/html' } });
    expect(info.status).toBe(200);
    expect(await info.json()).toMatchObject({
      name: 'slapface',
      transport: 'streamable-http',
      endpoint: 'http://localhost/mcp',
    });

    const sse = await app.request('/mcp', { headers: { accept: 'text/event-stream' } });
    expect(sse.status).toBe(405);
    expect(sse.headers.get('allow')).toBe('POST, OPTIONS');

    const del = await app.request('/mcp', { method: 'DELETE' });
    expect(del.status).toBe(405);

    const preflight = await app.request('/mcp', {
      method: 'OPTIONS',
      headers: {
        origin: 'https://inspector.example',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,mcp-protocol-version',
      },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe('*');
    expect(preflight.headers.get('access-control-allow-headers')).toContain('mcp-protocol-version');
  });

  it('forwards the caller IP to in-process API calls for rate limiting', async () => {
    const api = createTestApi();
    const apiFetch = vi.fn(api.fetch);
    const router = createMcpHttpRoutes({ apiFetch, previewSize: 0 });
    const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
      requestInit: { headers: { 'x-forwarded-for': '203.0.113.7' } },
      fetch: async (input, init) => router.request(String(input), init),
    });
    mcp = new Client({ name: 'slapface-ip-test', version: '1.0.0' });
    await mcp.connect(transport);

    const res = parseToolResult(
      await mcp.callTool({ name: 'lookup_memecoin', arguments: { query: 'pepe' } }),
    );
    expect(res.isError).toBe(false);
    const [, init] = apiFetch.mock.calls[0]!;
    expect((init?.headers as Record<string, string>)['x-forwarded-for']).toBe('203.0.113.7');
  });
});
