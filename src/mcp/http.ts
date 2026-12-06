/**
 * Hosted SlapFace MCP over Streamable HTTP (`POST /mcp`), stateless and serverless-friendly:
 * every request gets a fresh server + transport and plain JSON responses (no SSE), so it
 * runs as-is on Vercel Functions. Tool calls reach the REST API in-process via `apiFetch`.
 */
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { resolvePublicOrigin } from '../server/services/public-origin.js';
import { SlapFaceClient, type FetchLike } from './api/index.js';
import { SLAPFACE_MCP_NAME, SLAPFACE_MCP_VERSION, createSlapFaceMcpServer } from './server.js';

export const MCP_PATH = '/mcp';
export const MCP_DOCS_URL = 'https://github.com/highestagent/slapface#mcp-server';

export interface McpHttpOptions {
  /** How tools reach the SlapFace REST API — the app's own `fetch` when mounted in-process. */
  apiFetch: FetchLike;
  /** Overrides the origin used in returned links (defaults to PUBLIC_BASE_URL / Vercel host / request). */
  publicBaseUrl?: string;
  previewSize?: number;
}

const methodNotAllowed = () =>
  new Response(
    JSON.stringify({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed: this MCP endpoint is stateless — use POST.',
      },
      id: null,
    }),
    { status: 405, headers: { 'content-type': 'application/json', allow: 'POST, OPTIONS' } },
  );

export function createMcpHttpRoutes(options: McpHttpOptions) {
  const router = new Hono();

  router.use(
    MCP_PATH,
    cors({
      origin: '*',
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowHeaders: [
        'content-type',
        'accept',
        'authorization',
        'mcp-protocol-version',
        'mcp-session-id',
        'last-event-id',
      ],
      exposeHeaders: ['mcp-protocol-version', 'mcp-session-id'],
    }),
  );

  router.all(MCP_PATH, async (c) => {
    const origin = resolvePublicOrigin(c.req.url, options.publicBaseUrl);
    const method = c.req.method;

    if (method === 'GET' && !(c.req.header('accept') ?? '').includes('text/event-stream')) {
      // A human or crawler opened the URL — describe how to connect.
      return c.json({
        name: SLAPFACE_MCP_NAME,
        title: 'SlapFace',
        version: SLAPFACE_MCP_VERSION,
        description: 'Live crypto stickers, GIFs, raid packs and share cards from CoinGecko data.',
        transport: 'streamable-http',
        endpoint: `${origin}${MCP_PATH}`,
        docs: MCP_DOCS_URL,
      });
    }
    if (method === 'GET' || method === 'DELETE') return methodNotAllowed();

    // Keep per-IP rate limits (e.g. share links) attributed to the real caller.
    const forwardedFor = c.req.header('x-forwarded-for') ?? c.req.header('x-real-ip');
    const client = new SlapFaceClient({
      baseUrl: origin,
      fetch: options.apiFetch,
      headers: forwardedFor ? { 'x-forwarded-for': forwardedFor } : undefined,
    });
    const server = createSlapFaceMcpServer({ client, previewSize: options.previewSize });
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    await server.connect(transport);
    try {
      return await transport.handleRequest(c.req.raw);
    } finally {
      await server.close();
    }
  });

  return router;
}
