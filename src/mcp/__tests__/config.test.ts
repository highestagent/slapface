import { describe, expect, it } from 'vitest';
import { DEFAULT_SLAPFACE_API_URL } from '../api/index.js';
import { readStdioConfig } from '../config.js';

describe('stdio config', () => {
  it('defaults to the hosted API, cwd output and 384px previews', () => {
    const config = readStdioConfig({}, '/work');
    expect(config).toMatchObject({
      baseUrl: DEFAULT_SLAPFACE_API_URL,
      outputDir: '/work',
      previewSize: 384,
      timeoutMs: undefined,
    });
    expect(config.userAgent).toMatch(/^slapface-mcp\//);
  });

  it('reads overrides from the environment', () => {
    const config = readStdioConfig(
      {
        SLAPFACE_API_URL: 'http://localhost:3001/',
        SLAPFACE_OUTPUT_DIR: '/tmp/stickers',
        SLAPFACE_PREVIEW_SIZE: '0',
        SLAPFACE_TIMEOUT_MS: '60000',
      },
      '/work',
    );
    expect(config).toMatchObject({
      baseUrl: 'http://localhost:3001',
      outputDir: '/tmp/stickers',
      previewSize: 0,
      timeoutMs: 60000,
    });
  });

  it('rejects malformed values', () => {
    expect(() => readStdioConfig({ SLAPFACE_PREVIEW_SIZE: 'big' })).toThrow(
      /SLAPFACE_PREVIEW_SIZE/,
    );
    expect(() => readStdioConfig({ SLAPFACE_API_URL: 'slapface.vercel.app' })).toThrow(/http/);
  });
});
