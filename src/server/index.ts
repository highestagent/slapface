import 'dotenv/config';
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { CoinGeckoClient } from './services/coingecko';
import { ImageProxyService } from './services/image-proxy';

const port = Number(process.env.PORT ?? 3001);

const coingecko = new CoinGeckoClient({
  apiKey: process.env.COINGECKO_API_KEY,
  plan: (process.env.COINGECKO_API_PLAN as 'auto' | 'demo' | 'pro' | 'keyless') || 'auto',
});
const imageProxy = new ImageProxyService();
const app = createApp({ coingecko, imageProxy });

serve({ fetch: app.fetch, port }, (info) => {
  console.log(
    `GeckoStamp API listening on http://localhost:${info.port} (CoinGecko mode: ${coingecko.getActiveMode()})`,
  );
});
