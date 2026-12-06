import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { STARTER_RECIPES } from '../../shared/sticker/index.js';
import { createApp } from '../app.js';
import { CoinGeckoClient } from '../services/coingecko.js';
import { ImageProxyService } from '../services/image-proxy.js';
import { TelegramBotService } from '../services/telegram.js';

function createMockCoinGeckoFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes('/nfts/pudgy-penguins')) {
      return new Response(
        JSON.stringify({
          id: 'pudgy-penguins',
          name: 'Pudgy Penguins',
          symbol: 'PPG',
          asset_platform_id: 'ethereum',
          image: { small_2x: null, small: null },
          banner_image: null,
          native_currency_symbol: 'ETH',
          floor_price: { native_currency: 11.45, usd: 39160 },
          floor_price_24h_percentage_change: { usd: 12.6 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (url.includes('/nfts/bored-ape-yacht-club')) {
      return new Response(
        JSON.stringify({
          id: 'bored-ape-yacht-club',
          name: 'Bored Ape Yacht Club',
          symbol: 'BAYC',
          asset_platform_id: 'ethereum',
          image: { small_2x: null, small: null },
          banner_image: null,
          native_currency_symbol: 'ETH',
          floor_price: { native_currency: 5.5, usd: 18500 },
          floor_price_24h_percentage_change: { usd: -14.2 },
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

describe('Telegram & Discord Bot Distribution APIs (/api/v1/bots)', () => {
  it('publishes a 512px WebP sticker pack to Telegram and returns t.me/addstickers link', async () => {
    const telegramCalls: Array<{ url: string; method: string }> = [];
    const mockTgFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      telegramCalls.push({ url, method: init?.method ?? 'GET' });
      if (url.endsWith('/getMe')) {
        return new Response(JSON.stringify({ ok: true, result: { username: 'SlapFaceBot' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.endsWith('/createNewStickerSet')) {
        return new Response(JSON.stringify({ ok: true, result: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true, result: {} }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    const cgFetch = createMockCoinGeckoFetch();
    const app = createApp({
      coingecko: new CoinGeckoClient({
        fetchImpl: cgFetch as unknown as typeof fetch,
      }),
      imageProxy: new ImageProxyService({ fetchImpl: cgFetch as unknown as typeof fetch }),
      bots: {
        telegram: new TelegramBotService({
          botToken: '123456:FAKE-TG-TOKEN',
          ownerUserId: '987654321',
          webhookSecret: 'super-secret-hook',
          fetchImpl: mockTgFetch as unknown as typeof fetch,
        }),
        discordApplicationId: '111222333444555666',
        publicBaseUrl: 'https://slapface.example',
      },
    });

    const statusRes = await app.request('/api/v1/bots/status');
    expect(statusRes.status).toBe(200);
    const statusJson = await statusRes.json();
    expect(statusJson.telegram.configured).toBe(true);
    expect(statusJson.telegram.canPublishPack).toBe(true);
    expect(statusJson.telegram.botUsername).toBe('SlapFaceBot');
    expect(statusJson.telegram.addToGroupUrl).toBe('https://t.me/SlapFaceBot?startgroup=true');
    expect(statusJson.discord.inviteUrl).toContain('client_id=111222333444555666');
    expect(JSON.stringify(statusJson)).not.toContain('FAKE-TG-TOKEN');
    expect(JSON.stringify(statusJson)).not.toContain('super-secret-hook');

    const publishRes = await app.request('/api/v1/bots/telegram/publish-pack', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'pudgy_memes',
        title: 'Pudgy Viral Pack',
        stickers: [STARTER_RECIPES[0]!.spec],
      }),
    });
    expect(publishRes.status).toBe(200);
    const publishJson = await publishRes.json();
    expect(publishJson.ok).toBe(true);
    expect(publishJson.installUrl).toMatch(
      /^https:\/\/t\.me\/addstickers\/pudgy_memes_[a-z0-9]+_by_slapfacebot$/,
    );
    expect(telegramCalls.some((c) => c.url.endsWith('/createNewStickerSet'))).toBe(true);

    // Webhook secret check
    const badSecretRes = await app.request('/api/v1/bots/telegram/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-telegram-bot-api-secret-token': 'wrong-secret',
      },
      body: JSON.stringify({ message: { chat: { id: 42 }, text: '/meme pudgy' } }),
    });
    expect(badSecretRes.status).toBe(401);

    const hookRes = await app.request('/api/v1/bots/telegram/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-telegram-bot-api-secret-token': 'super-secret-hook',
      },
      body: JSON.stringify({ message: { chat: { id: 42 }, text: '/vs pudgy bayc' } }),
    });
    expect(hookRes.status).toBe(200);
    const hookJson = await hookRes.json();
    expect(hookJson.handled).toBe(true);
    expect(hookJson.winner).toBe('left');
    expect(telegramCalls.some((c) => c.url.endsWith('/sendSticker'))).toBe(true);
    expect(telegramCalls.some((c) => c.url.endsWith('/sendMessage'))).toBe(true);
  });

  it('verifies Discord Ed25519 signatures, answers PING, and executes /meme & /vs commands', async () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const spkiDer = publicKey.export({ type: 'spki', format: 'der' });
    const rawPublicKeyHex = spkiDer.subarray(spkiDer.length - 32).toString('hex');

    const sign = (timestamp: string, body: string) =>
      crypto.sign(null, Buffer.from(`${timestamp}${body}`, 'utf-8'), privateKey).toString('hex');

    const cgFetch = createMockCoinGeckoFetch();
    const app = createApp({
      coingecko: new CoinGeckoClient({
        fetchImpl: cgFetch as unknown as typeof fetch,
      }),
      imageProxy: new ImageProxyService({ fetchImpl: cgFetch as unknown as typeof fetch }),
      bots: {
        discordPublicKey: rawPublicKeyHex,
        publicBaseUrl: 'https://slapface.example',
      },
    });

    // Tampered signature must return 401
    const badRes = await app.request('/api/v1/bots/discord/interactions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-signature-ed25519': '00'.repeat(64),
        'x-signature-timestamp': '1700000000',
      },
      body: JSON.stringify({ type: 1 }),
    });
    expect(badRes.status).toBe(401);

    // Valid PING
    const pingBody = JSON.stringify({ type: 1 });
    const pingTs = '1700000001';
    const pingRes = await app.request('/api/v1/bots/discord/interactions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-signature-ed25519': sign(pingTs, pingBody),
        'x-signature-timestamp': pingTs,
      },
      body: pingBody,
    });
    expect(pingRes.status).toBe(200);
    expect(await pingRes.json()).toEqual({ type: 1 });

    // Valid /meme slash command with animated=true
    const memeBody = JSON.stringify({
      type: 2,
      data: {
        name: 'meme',
        options: [
          { name: 'nft', value: 'pudgy' },
          { name: 'animated', value: true },
        ],
      },
    });
    const memeTs = '1700000002';
    const memeRes = await app.request('/api/v1/bots/discord/interactions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-signature-ed25519': sign(memeTs, memeBody),
        'x-signature-timestamp': memeTs,
      },
      body: memeBody,
    });
    expect(memeRes.status).toBe(200);
    const memeJson = await memeRes.json();
    expect(memeJson.type).toBe(4);
    expect(memeJson.data.embeds[0].title).toContain('VALHALLA PUMP');
    expect(memeJson.data.embeds[0].image.url).toContain('format=gif');
    expect(memeJson.data.components[0].components[0].url).toContain('/nft/pudgy-penguins');

    // Zero-token Studio bot command simulator
    const simRes = await app.request('/api/v1/bots/simulate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ command: '/vs pudgy bayc' }),
    });
    expect(simRes.status).toBe(200);
    const simJson = await simRes.json();
    expect(simJson.ok).toBe(true);
    expect(simJson.kind).toBe('vs');
    expect(simJson.title).toContain('MOGGED!!');
  });
});
