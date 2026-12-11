import type { MemecoinTarget } from '../../shared/sticker/index.js';
import type { CoinGeckoClient } from './coingecko.js';

/**
 * Solana Actions (Blinks) support: https://solana.com/docs/advanced/actions
 *
 * SlapFace never holds keys or signs anything. The POST endpoint returns an unsigned
 * Jupiter swap transaction (SOL -> token) for the wallet that asked for it; the user's
 * wallet shows it, simulates it, and the user decides whether to sign.
 */

export const SOL_MINT = 'So11111111111111111111111111111111111111112';
export const SOLANA_MAINNET_BLOCKCHAIN_ID = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp';
export const ACTION_VERSION = '2.4';
export const LAMPORTS_PER_SOL = 1_000_000_000;

/** Preset buy sizes shown as buttons on the Blink, in SOL. */
export const BLINK_BUY_PRESETS_SOL = [0.1, 0.5, 1] as const;
export const MIN_BUY_SOL = 0.001;
export const MAX_BUY_SOL = 100;
const DEFAULT_SLIPPAGE_BPS = 100;

export const ACTIONS_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
  'Access-Control-Expose-Headers': 'X-Action-Version, X-Blockchain-Ids',
  'X-Action-Version': ACTION_VERSION,
  'X-Blockchain-Ids': SOLANA_MAINNET_BLOCKCHAIN_ID,
};

export class SolanaActionError extends Error {
  constructor(
    public readonly status: 400 | 404 | 422 | 502,
    message: string,
  ) {
    super(message);
    this.name = 'SolanaActionError';
  }
}

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** Decodes a base58 string, or returns null if it contains characters outside the alphabet. */
export function decodeBase58(input: string): Uint8Array | null {
  const bytes: number[] = [];
  for (const char of input) {
    let carry = BASE58_ALPHABET.indexOf(char);
    if (carry < 0) return null;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i]! * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (const char of input) {
    if (char !== '1') break;
    bytes.push(0);
  }
  return Uint8Array.from(bytes.reverse());
}

/** True when the string is a base58-encoded 32-byte Solana public key. */
export function isSolanaPublicKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 32 || trimmed.length > 44) return false;
  return decodeBase58(trimmed)?.length === 32;
}

export interface SolanaTokenTarget {
  token: MemecoinTarget;
  mint: string;
}

/**
 * Resolves a ticker, CoinGecko id, Solana mint or `solana:<mint>` to a token that trades on
 * Solana. Tokens that only exist on other chains are rejected with a clear message.
 */
export async function resolveSolanaToken(
  coingecko: CoinGeckoClient,
  query: string,
): Promise<SolanaTokenTarget> {
  const token = await coingecko.resolveMemecoinTarget(query);

  if (token.kind === 'onchain') {
    if (token.network !== 'solana' || !isSolanaPublicKey(token.address)) {
      throw new SolanaActionError(
        422,
        `${token.symbol.toUpperCase()} trades on ${token.network}, not Solana. Blinks work with Solana tokens only.`,
      );
    }
    return { token, mint: token.address };
  }

  const mint = await coingecko.getSolanaMint(token.id);
  if (!mint || !isSolanaPublicKey(mint)) {
    throw new SolanaActionError(
      422,
      `${token.symbol.toUpperCase()} has no Solana token listed on CoinGecko. Blinks work with Solana tokens only.`,
    );
  }
  return { token, mint };
}

/** Parses and bounds-checks a SOL amount from a query string. */
export function parseBuyAmountSol(raw: string | undefined): number {
  const amount = Number(raw);
  if (!raw || !Number.isFinite(amount) || amount < MIN_BUY_SOL || amount > MAX_BUY_SOL) {
    throw new SolanaActionError(
      400,
      `Enter an amount between ${MIN_BUY_SOL} and ${MAX_BUY_SOL} SOL.`,
    );
  }
  return amount;
}

export interface JupiterSwapOptions {
  outputMint: string;
  amountSol: number;
  userPublicKey: string;
  slippageBps?: number;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}

/**
 * Builds an unsigned SOL -> token swap through Jupiter and returns the base64-encoded
 * versioned transaction, ready to hand back as a Solana Action POST response.
 */
export async function buildJupiterBuyTransaction(opts: JupiterSwapOptions): Promise<string> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const baseUrl = (
    opts.baseUrl ??
    process.env.JUPITER_API_BASE ??
    'https://lite-api.jup.ag/swap/v1'
  ).replace(/\/+$/, '');
  const lamports = Math.round(opts.amountSol * LAMPORTS_PER_SOL);

  const quoteUrl = new URL(`${baseUrl}/quote`);
  quoteUrl.searchParams.set('inputMint', SOL_MINT);
  quoteUrl.searchParams.set('outputMint', opts.outputMint);
  quoteUrl.searchParams.set('amount', String(lamports));
  quoteUrl.searchParams.set('slippageBps', String(opts.slippageBps ?? DEFAULT_SLIPPAGE_BPS));

  const quoteRes = await safeFetch(fetchImpl, quoteUrl.toString(), { method: 'GET' });
  if (!quoteRes.ok) {
    throw new SolanaActionError(
      502,
      'Jupiter has no swap route for this token right now. Try again shortly.',
    );
  }
  const quote: unknown = await quoteRes.json();

  const swapRes = await safeFetch(fetchImpl, `${baseUrl}/swap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey: opts.userPublicKey,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: 'auto',
    }),
  });
  if (!swapRes.ok) {
    throw new SolanaActionError(502, 'Jupiter could not build the swap transaction.');
  }
  const swap = (await swapRes.json()) as { swapTransaction?: unknown };
  if (typeof swap.swapTransaction !== 'string' || swap.swapTransaction.length === 0) {
    throw new SolanaActionError(502, 'Jupiter returned no swap transaction.');
  }
  return swap.swapTransaction;
}

async function safeFetch(fetchImpl: typeof fetch, url: string, init: RequestInit) {
  try {
    return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new SolanaActionError(502, 'Could not reach Jupiter. Try again shortly.');
  }
}
