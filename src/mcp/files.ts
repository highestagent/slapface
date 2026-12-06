/** Node filesystem FileSink for the local stdio server (`save_to`, `mascot_path`). */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { FileSink } from './context.js';

const MAX_READ_BYTES = 10 * 1024 * 1024;

export function createLocalFileSink(options: { cwd?: string } = {}): FileSink {
  const cwd = options.cwd ?? process.cwd();
  const resolvePath = (target: string) => {
    const trimmed = target.trim();
    const expanded =
      trimmed === '~' || trimmed.startsWith('~/')
        ? path.join(os.homedir(), trimmed.slice(1))
        : trimmed;
    return path.resolve(cwd, expanded);
  };

  return {
    async write(target, bytes) {
      const absolute = resolvePath(target);
      await mkdir(path.dirname(absolute), { recursive: true });
      await writeFile(absolute, bytes);
      return absolute;
    },
    async read(target) {
      const absolute = resolvePath(target);
      const info = await stat(absolute);
      if (!info.isFile()) throw new Error(`Not a file: ${absolute}`);
      if (info.size > MAX_READ_BYTES) throw new Error(`File too large (>10 MB): ${absolute}`);
      return new Uint8Array(await readFile(absolute));
    },
  };
}
