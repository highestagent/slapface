/**
 * Local SlapFace MCP server over stdio (Claude Desktop, Claude Code, Cursor, …).
 *   npm run mcp                      # tsx, from the repo
 *   node dist/mcp/stdio.js           # after `npm run build:mcp`
 * stdout carries the MCP protocol — log to stderr only.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SlapFaceClient } from './api/index.js';
import { readStdioConfig } from './config.js';
import { createLocalFileSink } from './files.js';
import { createSlapFaceMcpServer } from './server.js';

async function main() {
  const config = readStdioConfig();
  const server = createSlapFaceMcpServer({
    client: new SlapFaceClient({
      baseUrl: config.baseUrl,
      timeoutMs: config.timeoutMs,
      headers: { 'user-agent': config.userAgent },
    }),
    files: createLocalFileSink({ cwd: config.outputDir }),
    previewSize: config.previewSize,
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`SlapFace MCP ready · API ${config.baseUrl} · files → ${config.outputDir}`);

  const shutdown = async () => {
    await server.close().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('SlapFace MCP failed to start:', err instanceof Error ? err.message : err);
  process.exit(1);
});
