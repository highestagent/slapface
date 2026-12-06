import crypto from 'node:crypto';

export interface DiscordSlashCommandDef {
  name: string;
  description: string;
  options: Array<{
    type: number;
    name: string;
    description: string;
    required?: boolean;
  }>;
}

/**
 * Canonical Discord Application Slash Commands for SlapFace.
 * Register globally or per-guild using `npm run register:discord`.
 */
export const DISCORD_SLASH_COMMANDS: DiscordSlashCommandDef[] = [
  {
    name: 'meme',
    description: 'Summon a live market-reactive CoinGecko NFT meme sticker',
    options: [
      {
        type: 3, // STRING
        name: 'nft',
        description: 'NFT collection slug or search term (e.g. pudgy-penguins, milady, mad-lads)',
        required: true,
      },
      {
        type: 5, // BOOLEAN
        name: 'animated',
        description: 'Render as a looping animated GIF sticker',
        required: false,
      },
    ],
  },
  {
    name: 'vs',
    description: 'Launch a live CoinGecko Floor Battle VS sticker between two NFT collections',
    options: [
      {
        type: 3,
        name: 'left',
        description: 'Challenger A collection (e.g. pudgy-penguins)',
        required: true,
      },
      {
        type: 3,
        name: 'right',
        description: 'Challenger B collection (e.g. bored-ape-yacht-club)',
        required: true,
      },
      {
        type: 5,
        name: 'animated',
        description: 'Render as a looping animated GIF battle',
        required: false,
      },
    ],
  },
  {
    name: 'pack',
    description: 'Generate a 6-sticker viral NFT reaction pack powered by CoinGecko',
    options: [
      {
        type: 3,
        name: 'nft',
        description: 'NFT collection slug or search term (e.g. pudgy-penguins)',
        required: true,
      },
    ],
  },
  {
    name: 'raid',
    description: 'Cook a live memecoin raid sticker from any ticker or contract address',
    options: [
      {
        type: 3,
        name: 'token',
        description: 'Ticker (pepe, wif, bonk) or Solana/EVM contract address',
        required: true,
      },
      {
        type: 5,
        name: 'animated',
        description: 'Render as a looping animated GIF raid sticker',
        required: false,
      },
    ],
  },
  {
    name: 'flip',
    description: 'Launch a Memecoin Flippening VS sticker comparing 24h pump & MCAP',
    options: [
      {
        type: 3,
        name: 'left',
        description: 'Left ticker or CA (e.g. pepe)',
        required: true,
      },
      {
        type: 3,
        name: 'right',
        description: 'Right ticker or CA (e.g. wif)',
        required: true,
      },
      {
        type: 5,
        name: 'animated',
        description: 'Render as a looping animated GIF battle',
        required: false,
      },
    ],
  },
  {
    name: 'mcap',
    description: 'Cook a Market Cap Milestone progress bar flex sticker for any coin or CA',
    options: [
      {
        type: 3,
        name: 'token',
        description: 'Ticker or Solana/EVM contract address (e.g. wif, bonk)',
        required: true,
      },
      {
        type: 5,
        name: 'animated',
        description: 'Render as a looping animated GIF flex sticker',
        required: false,
      },
    ],
  },
];

// ASN.1 SPKI DER prefix for a raw 32-byte Ed25519 public key
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/**
 * Verifies a Discord Interactions Ed25519 signature using Node's native `crypto` module.
 */
export function verifyDiscordSignature(params: {
  publicKeyHex: string;
  signatureHex: string;
  timestamp: string;
  rawBody: string;
}): boolean {
  try {
    if (
      !/^[0-9a-fA-F]{64}$/.test(params.publicKeyHex) ||
      !/^[0-9a-fA-F]{128}$/.test(params.signatureHex) ||
      !params.timestamp
    ) {
      return false;
    }

    const spkiDer = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(params.publicKeyHex, 'hex')]);
    const keyObject = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
    const message = Buffer.from(`${params.timestamp}${params.rawBody}`, 'utf-8');
    const signature = Buffer.from(params.signatureHex, 'hex');
    return crypto.verify(null, message, keyObject, signature);
  } catch {
    return false;
  }
}

export interface DiscordStickerCardParams {
  title: string;
  description: string;
  imageUrl: string;
  colorHex: number;
  remixUrl: string;
  downloadUrl: string;
  downloadLabel?: string;
}

export function buildDiscordEmbedResponse(params: DiscordStickerCardParams) {
  return {
    type: 4, // CHANNEL_MESSAGE_WITH_SOURCE
    data: {
      embeds: [
        {
          title: params.title,
          description: params.description,
          color: params.colorHex,
          image: { url: params.imageUrl },
          footer: { text: 'SlapFace · Powered by CoinGecko API' },
        },
      ],
      components: [
        {
          type: 1, // ACTION_ROW
          components: [
            {
              type: 2, // BUTTON
              style: 5, // LINK
              label: 'Remix on SlapFace',
              url: params.remixUrl,
            },
            {
              type: 2,
              style: 5,
              label: params.downloadLabel ?? 'Download Sticker',
              url: params.downloadUrl,
            },
          ],
        },
      ],
    },
  };
}

export async function registerDiscordCommands(params: {
  applicationId: string;
  botToken: string;
  guildId?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; count: number; scope: 'guild' | 'global' }> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const endpoint = params.guildId
    ? `https://discord.com/api/v10/applications/${encodeURIComponent(params.applicationId)}/guilds/${encodeURIComponent(params.guildId)}/commands`
    : `https://discord.com/api/v10/applications/${encodeURIComponent(params.applicationId)}/commands`;

  const res = await fetchImpl(endpoint, {
    method: 'PUT',
    headers: {
      Authorization: `Bot ${params.botToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(DISCORD_SLASH_COMMANDS),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Discord command registration failed (${res.status}): ${body}`);
  }

  return {
    ok: true,
    count: DISCORD_SLASH_COMMANDS.length,
    scope: params.guildId ? 'guild' : 'global',
  };
}
