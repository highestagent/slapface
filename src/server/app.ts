import fs from 'node:fs';
import path from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { ZodError } from 'zod';
import { createBotRoutes, type BotRoutesConfig } from './routes/bots';
import { createMarketRoutes } from './routes/market';
import { createStickerRoutes } from './routes/stickers';
import { CoinGeckoApiError, CoinGeckoClient } from './services/coingecko';
import { ImageProxyError, ImageProxyService } from './services/image-proxy';
import { TelegramBotError } from './services/telegram';

export interface AppDependencies {
  coingecko?: CoinGeckoClient;
  imageProxy?: ImageProxyService;
  bots?: BotRoutesConfig;
}

export function createApp(deps: AppDependencies = {}) {
  const coingecko =
    deps.coingecko ??
    new CoinGeckoClient({
      apiKey: process.env.COINGECKO_API_KEY,
      plan: (process.env.COINGECKO_API_PLAN as 'auto' | 'demo' | 'pro' | 'keyless') || 'auto',
    });
  const imageProxy = deps.imageProxy ?? new ImageProxyService();

  const app = new Hono();
  const isVercel = Boolean(process.env.VERCEL);

  // Vercel Edge automatically compresses responses; enable Hono compress for local/self-hosted Node
  if (!isVercel) {
    app.use('*', compress());
  }
  app.use('/api/*', cors());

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

  app.route('/api/v1', createMarketRoutes(coingecko, imageProxy));
  app.route('/api/v1', createStickerRoutes(coingecko, imageProxy));
  app.route('/api/v1', createBotRoutes(coingecko, imageProxy, deps.bots));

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

    return c.text('GeckoStamp API server running. Start Vite dev server for the Studio UI.', 404);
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
