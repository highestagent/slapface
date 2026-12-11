import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { CoinGeckoClient } from '../services/coingecko.js';
import { ImageProxyService } from '../services/image-proxy.js';
import { decodeBase58, isSolanaPublicKey } from '../services/solana-actions.js';

const WIF_MINT = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm';
const WALLET = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const FAKE_TX = Buffer.from('unsigned-versioned-tx').toString('base64');

const wifCoin = {
  kind: 'coin' as const,
  id: 'dogwifcoin',
  name: 'dogwifhat',
  symbol: 'wif',
  vsCurrency: 'usd',
  imageUrl: null,
  currentPrice: 0.42,
  priceChange24h: 12.34,
  priceChange7d: null,
  marketCap: 420_000_000,
  marketCapRank: 90,
  volume24h: 1_000_000,
  athChangePercentage: null,
  circulatingSupply: null,
  sparkline7d: [],
  lastUpdated: null,
};

function setup(opts: { solanaMint?: string | null; jupiterOk?: boolean } = {}) {
  const coingecko = new CoinGeckoClient({ fetchImpl: vi.fn() as unknown as typeof fetch });
  vi.spyOn(coingecko, 'resolveMemecoinTarget').mockResolvedValue(wifCoin);
  vi.spyOn(coingecko, 'getSolanaMint').mockResolvedValue(
    opts.solanaMint === undefined ? WIF_MINT : opts.solanaMint,
  );

  const jupiterFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (opts.jupiterOk === false) return new Response('{}', { status: 400 });
    if (url.includes('/quote')) {
      return Response.json({ inputMint: 'SOL', outputMint: WIF_MINT, outAmount: '1000' });
    }
    if (url.endsWith('/swap') && init?.method === 'POST') {
      return Response.json({ swapTransaction: FAKE_TX });
    }
    return new Response('not found', { status: 404 });
  });

  const app = createApp({
    coingecko,
    imageProxy: new ImageProxyService(),
    actions: { jupiterFetch: jupiterFetch as unknown as typeof fetch },
  });
  return { app, jupiterFetch };
}

describe('Solana Actions (Blinks)', () => {
  it('validates Solana public keys', () => {
    expect(isSolanaPublicKey(WALLET)).toBe(true);
    expect(isSolanaPublicKey(WIF_MINT)).toBe(true);
    expect(isSolanaPublicKey('0x6982508145454ce325ddbe47a25d4ec3d2311933')).toBe(false);
    expect(isSolanaPublicKey('not-a-wallet')).toBe(false);
    expect(decodeBase58('11111111111111111111111111111111')?.length).toBe(32);
  });

  it('serves actions.json mapping /coin/* links to the Action API', async () => {
    const { app } = setup();
    const res = await app.request('/actions.json');
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    const body = await res.json();
    expect(body.rules).toContainEqual({ pathPattern: '/coin/*', apiPath: '/api/actions/raid/*' });
  });

  it('returns Blink metadata with the live sticker and buy buttons', async () => {
    const { app } = setup();
    const res = await app.request('http://localhost/api/actions/raid/wif');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-action-version')).toBe('2.4');
    expect(res.headers.get('x-blockchain-ids')).toContain('solana:');
    expect(res.headers.get('access-control-expose-headers')).toContain('X-Action-Version');

    const body = await res.json();
    expect(body.type).toBe('action');
    expect(body.icon).toMatch(/\/api\/v1\/stickers\/raid\/dogwifcoin\?format=png/);
    expect(body.title).toContain('$WIF');
    expect(body.title).toContain('+12.3% 24h');
    expect(body.description).toContain('CoinGecko');
    const hrefs = body.links.actions.map((a: { href: string }) => a.href);
    expect(hrefs).toContain('/api/actions/raid/dogwifcoin/buy?amount=0.1');
    expect(hrefs).toContain('/api/actions/raid/dogwifcoin/buy?amount={amount}');
  });

  it('answers CORS preflight for Action endpoints', async () => {
    const { app } = setup();
    const res = await app.request('/api/actions/raid/wif/buy', { method: 'OPTIONS' });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-methods')).toContain('POST');
    expect(res.headers.get('access-control-allow-headers')).toContain('X-Accept-Action-Version');
  });

  it('rejects tokens that are not on Solana', async () => {
    const { app } = setup({ solanaMint: null });
    const res = await app.request('/api/actions/raid/pepe');
    expect(res.status).toBe(422);
    expect((await res.json()).message).toMatch(/Solana tokens only/);
  });

  it('returns an unsigned Jupiter swap transaction for the requesting wallet', async () => {
    const { app, jupiterFetch } = setup();
    const res = await app.request('/api/actions/raid/wif/buy?amount=0.5', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: WALLET }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe('transaction');
    expect(body.transaction).toBe(FAKE_TX);

    const quoteUrl = new URL(String(jupiterFetch.mock.calls[0]![0]));
    expect(quoteUrl.searchParams.get('outputMint')).toBe(WIF_MINT);
    expect(quoteUrl.searchParams.get('amount')).toBe('500000000');
    const swapBody = JSON.parse(String(jupiterFetch.mock.calls[1]![1]!.body));
    expect(swapBody.userPublicKey).toBe(WALLET);
  });

  it('rejects bad accounts and amounts before calling Jupiter', async () => {
    const { app, jupiterFetch } = setup();
    const badAccount = await app.request('/api/actions/raid/wif/buy?amount=0.1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: 'nope' }),
    });
    expect(badAccount.status).toBe(400);

    const badAmount = await app.request('/api/actions/raid/wif/buy?amount=1000', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: WALLET }),
    });
    expect(badAmount.status).toBe(400);
    expect(jupiterFetch).not.toHaveBeenCalled();
  });

  it('reports a 502 when Jupiter has no route', async () => {
    const { app } = setup({ jupiterOk: false });
    const res = await app.request('/api/actions/raid/wif/buy?amount=0.1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: WALLET }),
    });
    expect(res.status).toBe(502);
    expect((await res.json()).message).toMatch(/Jupiter/);
  });
});
