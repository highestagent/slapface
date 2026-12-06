import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { SlapFaceClient } from './api/index.js';

/**
 * Optional local filesystem access. Only the stdio (local) server gets one — it unlocks
 * `save_to` on render tools and `mascot_path` on raid packs. The hosted `/mcp` endpoint
 * never touches disk.
 */
export interface FileSink {
  /** Writes bytes and returns the absolute path written. */
  write(path: string, bytes: Uint8Array): Promise<string>;
  /** Reads a local file (e.g. a mascot image). */
  read(path: string): Promise<Uint8Array>;
}

export interface ToolContext {
  client: SlapFaceClient;
  files?: FileSink;
  /** Edge length (px) of the PNG preview attached to sticker results. 0 disables previews. */
  previewSize: number;
}

export const DEFAULT_PREVIEW_SIZE = 384;

/** A tool module registers one domain's tools (memecoins, NFTs, studio…) on the server. */
export type ToolModule = (server: McpServer, ctx: ToolContext) => void;
