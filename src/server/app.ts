import fs from 'node:fs';
import path from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { ZodError } from 'zod';
import { createMcpHttpRoutes } from '../mcp/http.js';
import { createActionRoutes, type ActionRoutesConfig } from './routes/actions.js';
import { createBotRoutes, type BotRoutesConfig } from './routes/bots.js';
import { createMarketRoutes } from './routes/market.js';
import {
  ShareStoreError,
  createShareApiRoutes,
  createShareLandingRoutes,
} from './routes/shares.js';
import { createStickerRoutes } from './routes/stickers.js';
import { CoinGeckoApiError, CoinGeckoClient } from './services/coingecko.js';
import { ImageProxyError, ImageProxyService } from './services/image-proxy.js';
import { createDefaultShareStore, type ShareStore } from './services/share-store.js';
import { TelegramBotError } from './services/telegram.js';

export interface AppDependencies {
  coingecko?: CoinGeckoClient;
  imageProxy?: ImageProxyService;
  shareStore?: ShareStore;
  bots?: BotRoutesConfig;
  actions?: ActionRoutesConfig;
}

export function createApp(deps: AppDependencies = {}) {
  const coingecko =
    deps.coingecko ??
    new CoinGeckoClient({
      apiKey: process.env.COINGECKO_API_KEY,
    });
  const imageProxy = deps.imageProxy ?? new ImageProxyService();
  const shareStore = deps.shareStore ?? createDefaultShareStore();

  const app = new Hono();
  const isVercel = Boolean(process.env.VERCEL);

  // Vercel Edge automatically compresses responses; enable Hono compress for local/self-hosted Node
  if (!isVercel) {
    app.use('*', compress());
  }
  app.use('/api/*', async (c, next) => {
    // Solana Actions set their own CORS + X-Action-Version headers (see routes/actions.ts).
    if (c.req.path.startsWith('/api/actions/')) return next();
    return cors()(c, next);
  });

  app.onError((err, c) => {
    if (err instanceof ZodError) {
      return c.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request parameters or sticker specification.',
            details: err.flatten(),
          },
        },
        400,
      );
    }

    if (err instanceof CoinGeckoApiError) {
      return c.json(
        {
          error: {
            code: err.code,
            message: err.message,
            details: err.details,
          },
        },
        err.status as 400 | 401 | 403 | 404 | 429 | 502 | 504,
      );
    }

    if (err instanceof ImageProxyError) {
      return c.json(
        {
          error: {
            code: err.code,
            message: err.message,
          },
        },
        err.status as 400 | 403 | 404 | 413 | 415 | 502,
      );
    }

    if (err instanceof ShareStoreError) {
      return c.json(
        {
          error: {
            code: err.code,
            message: err.message,
          },
        },
        err.status as 400 | 404 | 413 | 429 | 500,
      );
    }

    if (err instanceof TelegramBotError) {
      return c.json(
        {
          error: {
            code: err.code,
            message: err.message,
          },
        },
        err.status as 400 | 401 | 502 | 503,
      );
    }

    if (err instanceof SyntaxError) {
      return c.json(
        {
          error: {
            code: 'INVALID_JSON',
            message: 'Request body must be valid JSON.',
          },
        },
        400,
      );
    }

    return c.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : 'Unexpected server error.',
        },
      },
      500,
    );
  });

  app.route('/', createActionRoutes(coingecko, deps.actions));
  app.route('/api/v1', createMarketRoutes(coingecko, imageProxy));
  app.route('/api/v1', createStickerRoutes(coingecko, imageProxy));
  app.route('/api/v1', createShareApiRoutes(shareStore, coingecko, imageProxy));
  app.route('/api/v1', createBotRoutes(coingecko, imageProxy, deps.bots));
  app.route('/', createShareLandingRoutes(shareStore));
  // Hosted MCP endpoint: tools call this same app in-process (no extra network hop).
  app.route(
    '/',
    createMcpHttpRoutes({
      apiFetch: async (input, init) =>
        app.fetch(input instanceof Request ? input : new Request(input, init)),
    }),
  );

  app.notFound((c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json(
        {
          error: {
            code: 'NOT_FOUND',
            message: `Route ${c.req.method} ${c.req.path} does not exist.`,
          },
        },
        404,
      );
    }

    // SPA fallback in production builds
    const indexPath = path.resolve(process.cwd(), 'dist/client/index.html');
    if (fs.existsSync(indexPath)) {
      const html = fs.readFileSync(indexPath, 'utf-8');
      c.header('Cache-Control', 'no-cache');
      return c.html(html);
    }

    return c.text('SlapFace API server running. Start Vite dev server for the Studio UI.', 404);
  });

  // Serve self-hosted fonts & built client assets locally/self-hosted; on Vercel, CDN serves dist/client directly
  if (!isVercel) {
    const fontsDir = path.resolve(process.cwd(), 'assets/fonts');
    if (fs.existsSync(fontsDir)) {
      app.use('/fonts/*', async (c, next) => {
        await next();
        if (c.res.ok) {
          c.header('Cache-Control', 'public, max-age=31536000, immutable');
        }
      });
      app.use('/fonts/*', serveStatic({ root: './assets' }));
    }

    const clientDistDir = path.resolve(process.cwd(), 'dist/client');
    if (fs.existsSync(clientDistDir)) {
      app.use('/assets/*', async (c, next) => {
        await next();
        if (c.res.ok) {
          c.header('Cache-Control', 'public, max-age=31536000, immutable');
        }
      });
      app.use('/*', serveStatic({ root: './dist/client' }));
    }
  }

  return app;
}
