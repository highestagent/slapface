import { Hono, type Context } from 'hono';
import { generateMemecoinAutoMood, getMemecoinTicker } from '../../shared/sticker/index.js';
import { CoinGeckoApiError, type CoinGeckoClient } from '../services/coingecko.js';
import { resolvePublicOrigin } from '../services/public-origin.js';
import {
  ACTIONS_CORS_HEADERS,
  BLINK_BUY_PRESETS_SOL,
  MAX_BUY_SOL,
  MIN_BUY_SOL,
  SolanaActionError,
  buildJupiterBuyTransaction,
  isSolanaPublicKey,
  parseBuyAmountSol,
  resolveSolanaToken,
} from '../services/solana-actions.js';

export interface ActionRoutesConfig {
  /** Injected for tests; defaults to global fetch. */
  jupiterFetch?: typeof fetch;
}

function applyActionHeaders(c: Context) {
  for (const [key, value] of Object.entries(ACTIONS_CORS_HEADERS)) {
    c.header(key, value);
  }
}

function actionError(c: Context, err: unknown) {
  applyActionHeaders(c);
  if (err instanceof SolanaActionError) {
    return c.json({ message: err.message }, err.status);
  }
  if (err instanceof CoinGeckoApiError) {
    const status = err.status === 404 ? 404 : err.status === 400 ? 400 : 502;
    return c.json({ message: err.message }, status);
  }
  return c.json({ message: 'Something went wrong building this Blink. Try again shortly.' }, 500);
}

function formatUsd(value: number | null): string | null {
  if (value === null || !Number.isFinite(value)) return null;
  if (value >= 1) return `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  return `$${value.toPrecision(3)}`;
}

function formatPct(value: number | null): string | null {
  if (value === null || !Number.isFinite(value)) return null;
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}

/**
 * Solana Actions / Blinks:
 * - GET  /actions.json                         maps /coin/* share links to the Action API
 * - GET  /api/actions/raid/:query              Blink metadata: live raid sticker + buy buttons
 * - POST /api/actions/raid/:query/buy?amount=  unsigned Jupiter SOL -> token swap for `account`
 */
export function createActionRoutes(coingecko: CoinGeckoClient, config: ActionRoutesConfig = {}) {
  const router = new Hono();

  router.options('/actions.json', (c) => {
    applyActionHeaders(c);
    return c.body(null, 204);
  });
  router.get('/actions.json', (c) => {
    applyActionHeaders(c);
    return c.json({
      rules: [
        { pathPattern: '/coin/*', apiPath: '/api/actions/raid/*' },
        { pathPattern: '/api/actions/**', apiPath: '/api/actions/**' },
      ],
    });
  });

  router.options('/api/actions/*', (c) => {
    applyActionHeaders(c);
    return c.body(null, 204);
  });

  router.get('/api/actions/raid/:query', async (c) => {
    try {
      const query = c.req.param('query').trim();
      const { token, mint } = await resolveSolanaToken(coingecko, query);
      const origin = resolvePublicOrigin(c.req.url);
      const mood = generateMemecoinAutoMood(token);
      const ticker = getMemecoinTicker(token);
      const price = formatUsd(token.kind === 'coin' ? token.currentPrice : token.priceUsd);
      const change = formatPct(token.priceChange24h);
      const slug = token.kind === 'coin' ? token.id : `solana:${mint}`;
      const encodedSlug = encodeURIComponent(slug);
      const buyBase = `/api/actions/raid/${encodedSlug}/buy`;

      const priceLine = [price, change ? `${change} 24h` : null].filter(Boolean).join(' · ');

      applyActionHeaders(c);
      return c.json({
        type: 'action',
        icon: `${origin}/api/v1/stickers/raid/${encodedSlug}?format=png&size=512`,
        title: `${ticker} raid sticker${priceLine ? ` · ${priceLine}` : ''}`,
        description: `${mood.mood.emoji} ${mood.mood.headline} Live price from CoinGecko API. Buy ${ticker} with SOL, routed through Jupiter on Solana. Remix the sticker at ${origin}/coin/${encodedSlug}`,
        label: `Buy ${ticker}`,
        links: {
          actions: [
            ...BLINK_BUY_PRESETS_SOL.map((sol) => ({
              type: 'transaction',
              label: `Buy ${sol} SOL`,
              href: `${buyBase}?amount=${sol}`,
            })),
            {
              type: 'transaction',
              label: `Buy ${ticker}`,
              href: `${buyBase}?amount={amount}`,
              parameters: [
                {
                  type: 'number',
                  name: 'amount',
                  label: 'SOL amount',
                  required: true,
                  min: MIN_BUY_SOL,
                  max: MAX_BUY_SOL,
                },
              ],
            },
          ],
        },
      });
    } catch (err) {
      return actionError(c, err);
    }
  });

  router.post('/api/actions/raid/:query/buy', async (c) => {
    try {
      const amountSol = parseBuyAmountSol(c.req.query('amount'));
      let body: { account?: unknown };
      try {
        body = await c.req.json();
      } catch {
        throw new SolanaActionError(400, 'Request body must be JSON with an `account` field.');
      }
      if (!isSolanaPublicKey(body.account)) {
        throw new SolanaActionError(400, 'Invalid `account`: expected a Solana wallet address.');
      }

      const { token, mint } = await resolveSolanaToken(coingecko, c.req.param('query').trim());
      const transaction = await buildJupiterBuyTransaction({
        outputMint: mint,
        amountSol,
        userPublicKey: body.account.trim(),
        fetchImpl: config.jupiterFetch,
      });

      applyActionHeaders(c);
      return c.json({
        type: 'transaction',
        transaction,
        message: `Buying ${getMemecoinTicker(token)} with ${amountSol} SOL via Jupiter. Check the amounts in your wallet before you sign.`,
      });
    } catch (err) {
      return actionError(c, err);
    }
  });

  return router;
}
