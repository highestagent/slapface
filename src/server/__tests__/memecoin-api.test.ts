import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { CoinGeckoClient } from '../services/coingecko.js';
import { ImageProxyService } from '../services/image-proxy.js';
import { TelegramBotService, parseTelegramCommand } from '../services/telegram.js';

const SOLANA_CA = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm';
const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function createMemecoinMockFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes('/coins/markets')) {
      const parsedUrl = new URL(url);
      const idsParam = parsedUrl.searchParams.get('ids');
      const allCoins = [
        {
          id: 'pepe',
          symbol: 'pepe',
          name: 'Pepe',
          image: null,
          current_price: 0.000018,
          market_cap: 7_500_000_000,
          market_cap_rank: 22,
          total_volume: 1_900_000_000,
          price_change_percentage_24h: 18.4,
          sparkline_in_7d: { price: [0.000014, 0.000016, 0.000018] },
        },
        {
          id: 'dogwifcoin',
          symbol: 'wif',
          name: 'dogwifhat',
          image: null,
          current_price: 2.1,
          market_cap: 2_100_000_000,
          market_cap_rank: 45,
          total_volume: 420_000_000,
          price_change_percentage_24h: -6.2,
          sparkline_in_7d: { price: [2.4, 2.25, 2.1] },
        },
      ];
      const filtered = idsParam
        ? allCoins.filter((c) => idsParam.split(',').includes(c.id))
        : allCoins;
      return new Response(JSON.stringify(filtered), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.includes('/coins/pepe')) {
      return new Response(
        JSON.stringify({
          id: 'pepe',
          symbol: 'pepe',
          name: 'Pepe',
          market_cap_rank: 22,
          image: { large: null },
          market_data: {
            current_price: { usd: 0.000018 },
            market_cap: { usd: 7_500_000_000 },
            total_volume: { usd: 1_900_000_000 },
            price_change_percentage_24h: 18.4,
            price_change_percentage_7d: 31.2,
            sparkline_7d: { price: [0.000014, 0.000016, 0.000018] },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes('/coins/dogwifcoin')) {
      return new Response(
        JSON.stringify({
          id: 'dogwifcoin',
          symbol: 'wif',
          name: 'dogwifhat',
          market_cap_rank: 45,
          image: { large: null },
          market_data: {
            current_price: { usd: 2.1 },
            market_cap: { usd: 2_100_000_000 },
            total_volume: { usd: 420_000_000 },
            price_change_percentage_24h: -6.2,
            price_change_percentage_7d: -11.5,
            sparkline_7d: { price: [2.4, 2.25, 2.1] },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes('/search/pools')) {
      return new Response(
        JSON.stringify({
          data: [
            {
              id: 'solana_pool123',
              attributes: {
                address: 'pool123',
                name: 'WIF / SOL',
                base_token_price_usd: '2.10',
                price_change_percentage: { h24: '24.5' },
                volume_usd: { h24: '52000000' },
                reserve_in_usd: '12000000',
              },
              relationships: {
                base_token: { data: { id: `solana_${SOLANA_CA}` } },
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes(`/networks/solana/tokens/${SOLANA_CA}`)) {
      return new Response(
        JSON.stringify({
          data: {
            attributes: {
              name: 'dogwifhat',
              symbol: 'WIF',
              image_url: null,
              price_usd: '2.10',
              volume_usd: { h24: '52000000' },
              market_cap_usd: '75000000',
              fdv_usd: '75000000',
            },
          },
          included: [
            {
              type: 'pool',
              attributes: {
                price_change_percentage: { h24: '24.5' },
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'content-type': 'application/json' },
    });
  });
}

describe('Memecoin Viral Features API & Bot Commands', () => {
  it('parses /raid, /flip, /mcap, and /raidpack commands cleanly', () => {
    expect(parseTelegramCommand('/raid $pepe gif')).toEqual({
      kind: 'raid',
      query: '$pepe',
      animated: true,
    });
    expect(parseTelegramCommand('/flip pepe vs wif gif')).toEqual({
      kind: 'flip',
      leftQuery: 'pepe',
      rightQuery: 'wif',
      animated: true,
    });
    expect(parseTelegramCommand(`/mcap ${SOLANA_CA}`)).toEqual({
      kind: 'mcap',
      query: SOLANA_CA,
      animated: false,
    });
    expect(parseTelegramCommand('/raidpack bonk')).toEqual({
      kind: 'raidpack',
      query: 'bonk',
    });
  });

  it('serves memecoin markets, resolves raw Solana CAs, builds custom-mascot raid packs, flips, milestones, and OG pages', async () => {
    const cgFetch = createMemecoinMockFetch();
    const tgFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: true, result: { username: 'slapfacefun_bot' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );

    const app = createApp({
      coingecko: new CoinGeckoClient({ fetchImpl: cgFetch as unknown as typeof fetch }),
      imageProxy: new ImageProxyService({ fetchImpl: cgFetch as unknown as typeof fetch }),
      bots: {
        telegram: new TelegramBotService({
          botToken: '123:MOCK',
          ownerUserId: '10001',
          fetchImpl: tgFetch as unknown as typeof fetch,
        }),
        publicBaseUrl: 'https://slapface.example',
      },
    });

    // 1. Live CoinGecko Memecoin markets
    const marketsRes = await app.request('/api/v1/memecoins/markets');
    expect(marketsRes.status).toBe(200);
    const marketsJson = await marketsRes.json();
    expect(marketsJson.category).toBe('meme-token');
    expect(marketsJson.coins.length).toBe(2);

    // 2. Raw Solana Contract Address (CA) resolution with 24h % change + milestone
    const caRes = await app.request(`/api/v1/memecoins/resolve?q=${encodeURIComponent(SOLANA_CA)}`);
    expect(caRes.status).toBe(200);
    const caJson = await caRes.json();
    expect(caJson.token.kind).toBe('onchain');
    expect(caJson.token.network).toBe('solana');
    expect(caJson.token.priceChange24h).toBe(24.5);
    expect(caJson.milestone.targetLabel).toBe('$100M');
    expect(caJson.milestone.progressPct).toBe(75);

    // 3. POST /api/v1/stickers/raid-pack with custom mascot PNG
    const packRes = await app.request('/api/v1/stickers/raid-pack', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: SOLANA_CA,
        customImageUrl: TINY_PNG_DATA_URI,
      }),
    });
    expect(packRes.status).toBe(200);
    const packJson = await packRes.json();
    expect(packJson.count).toBe(6);
    const firstImg = packJson.stickers[0].layers.find(
      (l: { type: string }) => l.type === 'asset-image',
    );
    expect(firstImg.customImageUrl).toBe(TINY_PNG_DATA_URI);

    // 4. Flippening VS battle PNG & JSON
    const flipJsonRes = await app.request('/api/v1/stickers/flip?a=pepe&b=wif');
    expect(flipJsonRes.status).toBe(200);
    const flipJson = await flipJsonRes.json();
    expect(flipJson.winner).toBe('left');
    expect(flipJson.flipLabel).toContain('3.6X');

    const flipPngRes = await app.request('/api/v1/stickers/flip?a=pepe&b=wif&format=png&size=256');
    expect(flipPngRes.status).toBe(200);
    expect(flipPngRes.headers.get('content-type')).toBe('image/png');

    // 5. MCAP Milestone PNG & JSON
    const mcapRes = await app.request(
      `/api/v1/stickers/mcap/${encodeURIComponent(SOLANA_CA)}?format=png&size=256`,
    );
    expect(mcapRes.status).toBe(200);
    expect(mcapRes.headers.get('content-type')).toBe('image/png');
    expect(mcapRes.headers.get('x-mcap-target')).toBe('$100M');

    // 6. Zero-storage OG landing pages
    const coinLandingRes = await app.request('/coin/pepe');
    expect(coinLandingRes.status).toBe(200);
    const coinHtml = await coinLandingRes.text();
    expect(coinHtml).toContain('/api/v1/og/coin/pepe.png');
    expect(coinHtml).toContain('/?coin=pepe');

    const flipLandingRes = await app.request('/flip/pepe/wif');
    expect(flipLandingRes.status).toBe(200);
    const flipHtml = await flipLandingRes.text();
    expect(flipHtml).toContain('/api/v1/og/flip?a=pepe&amp;b=wif');
    expect(flipHtml).toContain('/?flip=pepe%2Cwif');

    // 7. Bot simulator for /raid, /flip, /mcap
    const simFlipRes = await app.request('/api/v1/bots/simulate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ command: '/flip pepe wif' }),
    });
    expect(simFlipRes.status).toBe(200);
    const simFlip = await simFlipRes.json();
    expect(simFlip.kind).toBe('flip');
    expect(simFlip.title).toContain('3.6X');

    const simMcapRes = await app.request('/api/v1/bots/simulate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ command: `/mcap ${SOLANA_CA}` }),
    });
    expect(simMcapRes.status).toBe(200);
    const simMcap = await simMcapRes.json();
    expect(simMcap.kind).toBe('mcap');
    expect(simMcap.title).toContain('$100M');
  });
});
