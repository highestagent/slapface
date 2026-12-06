/** Environment-driven config for the local stdio server. */
import { DEFAULT_SLAPFACE_API_URL, normalizeBaseUrl } from './api/index.js';
import { DEFAULT_PREVIEW_SIZE } from './context.js';
import { SLAPFACE_MCP_VERSION } from './server.js';

export interface StdioConfig {
  /** `SLAPFACE_API_URL` — defaults to the hosted API. Point it at http://localhost:3001 for dev. */
  baseUrl: string;
  /** `SLAPFACE_OUTPUT_DIR` — base folder for relative `save_to` / `mascot_path` paths. */
  outputDir: string;
  /** `SLAPFACE_PREVIEW_SIZE` — preview edge length; 0 disables previews. */
  previewSize: number;
  /** `SLAPFACE_TIMEOUT_MS` — per-request API timeout. */
  timeoutMs?: number;
  userAgent: string;
}

function intFromEnv(value: string | undefined, name: string): number | undefined {
  if (value === undefined || value.trim() === '') return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative integer (got "${value}")`);
  }
  return parsed;
}

export function readStdioConfig(
  env: NodeJS.ProcessEnv = process.env,
  cwd: string = process.cwd(),
): StdioConfig {
  return {
    baseUrl: normalizeBaseUrl(env.SLAPFACE_API_URL?.trim() || DEFAULT_SLAPFACE_API_URL),
    outputDir: env.SLAPFACE_OUTPUT_DIR?.trim() || cwd,
    previewSize:
      intFromEnv(env.SLAPFACE_PREVIEW_SIZE, 'SLAPFACE_PREVIEW_SIZE') ?? DEFAULT_PREVIEW_SIZE,
    timeoutMs: intFromEnv(env.SLAPFACE_TIMEOUT_MS, 'SLAPFACE_TIMEOUT_MS'),
    userAgent: `slapface-mcp/${SLAPFACE_MCP_VERSION}`,
  };
}
