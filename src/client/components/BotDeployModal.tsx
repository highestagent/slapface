import { useEffect, useState } from 'react';
import { Bot, Check, Copy, ExternalLink, Play, Send, Sparkles, Terminal, X } from 'lucide-react';
import type { StickerSpec } from '../../shared/sticker';
import {
  fetchBotStatus,
  publishPackToTelegram,
  simulateBotCommand,
  type BotSimulateResponse,
  type BotStatusResponse,
  type TelegramPublishResponse,
} from '../lib/api';

interface BotDeployModalProps {
  packName: string;
  packSpecs: StickerSpec[];
  currentSpec: StickerSpec;
  initialTab?: 'telegram' | 'discord' | 'test';
  onLoadSpec: (spec: StickerSpec, msg: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const SAMPLE_BOT_COMMANDS = ['/meme pudgy', '/meme milady gif', '/vs pudgy bayc', '/pack mad-lads'];

export function BotDeployModal({
  packName,
  packSpecs,
  currentSpec,
  initialTab = 'telegram',
  onLoadSpec,
  onNotify,
  onClose,
}: BotDeployModalProps) {
  const [tab, setTab] = useState<'telegram' | 'discord' | 'test'>(initialTab);
  const [status, setStatus] = useState<BotStatusResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Telegram publisher state
  const [tgTitle, setTgTitle] = useState(`${packName.replace(/-/g, ' ')} · GeckoStamp`);
  const [tgUserId, setTgUserId] = useState('');
  const [publishingTg, setPublishingTg] = useState(false);
  const [publishedPack, setPublishedPack] = useState<TelegramPublishResponse | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Live bot simulator state
  const [commandInput, setCommandInput] = useState('/vs pudgy bayc');
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState<BotSimulateResponse | null>(null);
  const [simError, setSimError] = useState<string | null>(null);

  useEffect(() => {
    fetchBotStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      onNotify('Copy failed — select manually');
    }
  };

  const stickersToPublish = packSpecs.length > 0 ? packSpecs : [currentSpec];

  const handlePublishTelegram = async () => {
    setPublishingTg(true);
    setPublishError(null);
    setPublishedPack(null);
    try {
      const res = await publishPackToTelegram({
        name: packName || 'geckostamp_pack',
        title: tgTitle.trim() || 'GeckoStamp Meme Pack',
        userId: tgUserId.trim() || undefined,
        stickers: stickersToPublish,
      });
      setPublishedPack(res);
      onNotify(`Published ${res.stickerCount} stickers to Telegram! 🎉`);
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Telegram publish failed');
    } finally {
      setPublishingTg(false);
    }
  };

  const handleSimulate = async (cmdOverride?: string) => {
    const cmd = (cmdOverride ?? commandInput).trim();
    if (!cmd) return;
    setCommandInput(cmd);
    setSimulating(true);
    setSimError(null);
    try {
      const res = await simulateBotCommand(cmd);
      setSimResult(res);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'Command simulation failed');
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card bot-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="sticker-brand-badge" aria-hidden="true">
              <Bot size={16} color="#23202A" />
            </div>
            <div>
              <h2 className="modal-title">Telegram &amp; Discord Bot Distribution</h2>
              <div className="modal-sub">
                Publish live 1-click Telegram packs &amp; summon CoinGecko meme stickers in group
                chats
              </div>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab ${tab === 'telegram' ? 'active' : ''}`}
            onClick={() => setTab('telegram')}
          >
            Telegram Pack &amp; Bot
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'discord' ? 'active' : ''}`}
            onClick={() => setTab('discord')}
          >
            Discord Slash Bot
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'test' ? 'active' : ''}`}
            onClick={() => setTab('test')}
          >
            Test Bot Commands Live
          </button>
        </div>

        <div className="modal-body">
          {tab === 'telegram' && (
            <div className="bot-section-stack">
              <div className="bot-status-card">
                <div>
                  <div className="bot-status-title">
                    1-Click Publish to <code>t.me/addstickers/...</code>
                  </div>
                  <div className="bot-status-sub">
                    Pushes {stickersToPublish.length} sticker
                    {stickersToPublish.length === 1 ? '' : 's'} (
                    {packSpecs.length > 0 ? 'your Pack Sheet' : 'current desk sticker'}) as 512×512
                    transparent WebP directly via Telegram Bot API.
                  </div>
                </div>
                <span
                  className={`bot-status-badge ${status?.telegram.configured ? 'ready' : 'setup'}`}
                >
                  {status?.telegram.configured ? 'BOT READY' : 'ADD TOKEN IN .env'}
                </span>
              </div>

              <div className="bot-form-grid">
                <div>
                  <label className="bot-label">Telegram Pack Title</label>
                  <input
                    type="text"
                    className="play-input"
                    value={tgTitle}
                    maxLength={64}
                    onChange={(e) => setTgTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="bot-label">Owner Telegram User ID (numeric)</label>
                  <input
                    type="text"
                    className="play-input"
                    placeholder={
                      status?.telegram.hasOwnerUserId
                        ? 'Using TELEGRAM_OWNER_USER_ID from .env'
                        : 'e.g. 123456789 (from @userinfobot)'
                    }
                    value={tgUserId}
                    onChange={(e) => setTgUserId(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="button"
                className="toy-btn toy-btn-green"
                style={{ width: '100%' }}
                disabled={publishingTg}
                onClick={() => void handlePublishTelegram()}
              >
                <Send size={15} />
                <span>
                  {publishingTg
                    ? 'Uploading 512px WebP Pack to Telegram…'
                    : `Publish ${stickersToPublish.length} Sticker${stickersToPublish.length === 1 ? '' : 's'} to Telegram`}
                </span>
              </button>

              {publishError && <div className="error-banner">{publishError}</div>}

              {publishedPack && (
                <div className="bot-success-card">
                  <div>
                    <div className="bot-status-title">Pack Live on Telegram! 🎉</div>
                    <div className="bot-status-sub">{publishedPack.installUrl}</div>
                  </div>
                  <a
                    href={publishedPack.installUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="toy-btn toy-btn-sunny toy-btn-sm"
                  >
                    <ExternalLink size={13} />
                    <span>Add Pack</span>
                  </a>
                </div>
              )}

              <div className="bot-endpoint-box">
                <div className="bot-endpoint-head">
                  <span>Telegram Group Chat Webhook (`/meme`, `/vs`, `/pack`)</span>
                  <button
                    type="button"
                    className="mini-pill-btn"
                    onClick={() =>
                      void copyValue(
                        'tg-hook',
                        status?.telegram.webhookUrl ??
                          `${window.location.origin}/api/v1/bots/telegram/webhook`,
                      )
                    }
                  >
                    {copiedKey === 'tg-hook' ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedKey === 'tg-hook' ? 'Copied' : 'Copy URL'}</span>
                  </button>
                </div>
                <pre className="code-block" style={{ marginTop: 6 }}>
                  {`# 1. Add TELEGRAM_BOT_TOKEN & TELEGRAM_OWNER_USER_ID to .env\n# 2. Point your BotFather webhook here:\n${status?.telegram.webhookUrl ?? `${window.location.origin}/api/v1/bots/telegram/webhook`}`}
                </pre>
              </div>
            </div>
          )}

          {tab === 'discord' && (
            <div className="bot-section-stack">
              <div className="bot-status-card">
                <div>
                  <div className="bot-status-title">
                    Discord Slash Commands (`/meme`, `/vs`, `/pack`)
                  </div>
                  <div className="bot-status-sub">
                    Built-in Ed25519 signature verification + live CoinGecko embeds, animated GIFs
                    &amp; Remix buttons.
                  </div>
                </div>
                <span
                  className={`bot-status-badge ${status?.discord.configured ? 'ready' : 'setup'}`}
                >
                  {status?.discord.configured ? 'ED25519 READY' : 'ADD KEY IN .env'}
                </span>
              </div>

              <div className="bot-cmd-grid">
                {(status?.discord.commands ?? []).map((cmd) => (
                  <div key={cmd.name} className="bot-cmd-card">
                    <code>/{cmd.name}</code>
                    <span>{cmd.description}</span>
                  </div>
                ))}
              </div>

              <div className="bot-endpoint-box">
                <div className="bot-endpoint-head">
                  <span>Discord Interactions Endpoint URL</span>
                  <button
                    type="button"
                    className="mini-pill-btn"
                    onClick={() =>
                      void copyValue(
                        'dc-hook',
                        status?.discord.interactionsUrl ??
                          `${window.location.origin}/api/v1/bots/discord/interactions`,
                      )
                    }
                  >
                    {copiedKey === 'dc-hook' ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedKey === 'dc-hook' ? 'Copied' : 'Copy URL'}</span>
                  </button>
                </div>
                <pre className="code-block" style={{ marginTop: 6 }}>
                  {`# 1. Add DISCORD_APPLICATION_ID, DISCORD_PUBLIC_KEY & DISCORD_BOT_TOKEN to .env\n# 2. Register slash commands once:\nnpm run register:discord\n\n# 3. Paste Interactions Endpoint URL in Discord Developer Portal:\n${status?.discord.interactionsUrl ?? `${window.location.origin}/api/v1/bots/discord/interactions`}`}
                </pre>
              </div>
            </div>
          )}

          {tab === 'test' && (
            <div className="bot-section-stack">
              <div className="bot-sim-bar">
                <Terminal size={15} />
                <input
                  type="text"
                  className="play-input"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSimulate();
                  }}
                  placeholder="Try /meme pudgy, /meme milady gif, /vs pudgy bayc…"
                />
                <button
                  type="button"
                  className="toy-btn toy-btn-berry toy-btn-sm"
                  disabled={simulating}
                  onClick={() => void handleSimulate()}
                >
                  <Play size={13} />
                  <span>{simulating ? 'Running…' : 'Run'}</span>
                </button>
              </div>

              <div className="nft-chain-row">
                {SAMPLE_BOT_COMMANDS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="nft-chain-chip"
                    onClick={() => void handleSimulate(sample)}
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {simError && <div className="error-banner">{simError}</div>}

              {simResult && (
                <div className="bot-sim-preview">
                  {simResult.imageUrl && (
                    <img
                      src={simResult.imageUrl}
                      alt={simResult.title}
                      className="bot-sim-sticker-img"
                    />
                  )}
                  <div className="bot-sim-meta">
                    <div className="bot-status-title">{simResult.title}</div>
                    <div className="bot-status-sub">{simResult.summary}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                      {simResult.spec && (
                        <button
                          type="button"
                          className="toy-btn toy-btn-sunny toy-btn-sm"
                          onClick={() => {
                            onLoadSpec(simResult.spec!, `Loaded bot meme "${simResult.title}" ✨`);
                            onClose();
                          }}
                        >
                          <Sparkles size={13} />
                          <span>Load onto Desk</span>
                        </button>
                      )}
                      {simResult.remixUrl && (
                        <button
                          type="button"
                          className="toy-btn toy-btn-sm"
                          onClick={() => void copyValue('sim-remix', simResult.remixUrl!)}
                        >
                          {copiedKey === 'sim-remix' ? <Check size={13} /> : <Copy size={13} />}
                          <span>
                            {copiedKey === 'sim-remix' ? 'Copied Remix URL' : 'Copy Remix URL'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
