import type { ToolModule } from '../context.js';
import { registerBotTools } from './bots.js';
import { registerDiscoveryTools } from './discovery.js';
import { registerMemecoinTools } from './memecoins.js';
import { registerNftTools } from './nfts.js';
import { registerSharingTools } from './sharing.js';
import { registerStudioTools } from './studio.js';

/** Every tool domain, in the order they are listed to clients. */
export const TOOL_MODULES: readonly ToolModule[] = [
  registerDiscoveryTools,
  registerMemecoinTools,
  registerNftTools,
  registerStudioTools,
  registerSharingTools,
  registerBotTools,
];
