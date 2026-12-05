import 'dotenv/config';
import { registerDiscordCommands } from '../src/server/services/discord';

const applicationId = process.env.DISCORD_APPLICATION_ID?.trim();
const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
const guildId = process.env.DISCORD_GUILD_ID?.trim() || undefined;

if (!applicationId || !botToken) {
  console.error(
    'Missing DISCORD_APPLICATION_ID or DISCORD_BOT_TOKEN in .env. See .env.example for setup.',
  );
  process.exit(1);
}

registerDiscordCommands({ applicationId, botToken, guildId })
  .then((res) => {
    console.log(`Registered ${res.count} GeckoStamp Discord slash commands (${res.scope}).`);
  })
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
