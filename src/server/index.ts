import 'dotenv/config';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { CoinGeckoClient } from './services/coingecko.js';
import { ImageProxyService } from './services/image-proxy.js';

const port = Number(process.env.PORT ?? 3001);

const coingecko = new CoinGeckoClient({
  apiKey: process.env.COINGECKO_API_KEY,
});
const imageProxy = new ImageProxyService();
const app = createApp({ coingecko, imageProxy });

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`GeckoStamp API listening on http://localhost:${info.port}`);
});
