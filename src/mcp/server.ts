/**
 * SlapFace MCP server factory. Transport-agnostic: the stdio entry (local agents) and the
 * `/mcp` HTTP route (hosted) both build the same server around a SlapFaceClient.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { SlapFaceClient } from './api/index.js';
import { DEFAULT_PREVIEW_SIZE, type FileSink, type ToolContext } from './context.js';
import { SERVER_INSTRUCTIONS } from './guide.js';
import { registerPrompts } from './prompts.js';
import { registerResources } from './resources.js';
import { TOOL_MODULES } from './tools/index.js';

export const SLAPFACE_MCP_NAME = 'slapface';
export const SLAPFACE_MCP_VERSION = '1.0.0';

export interface SlapFaceMcpOptions {
  client: SlapFaceClient;
  /** Local filesystem access (stdio only) — enables `save_to` and `mascot_path`. */
  files?: FileSink;
  /** PNG preview edge length attached to sticker results; 0 disables previews. */
  previewSize?: number;
}

export function createSlapFaceMcpServer(options: SlapFaceMcpOptions): McpServer {
  const ctx: ToolContext = {
    client: options.client,
    files: options.files,
    previewSize: options.previewSize ?? DEFAULT_PREVIEW_SIZE,
  };

  const server = new McpServer(
    { name: SLAPFACE_MCP_NAME, title: 'SlapFace', version: SLAPFACE_MCP_VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );

  for (const register of TOOL_MODULES) register(server, ctx);
  registerResources(server, ctx);
  registerPrompts(server, ctx);

  return server;
}
