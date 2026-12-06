import { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Play,
  Send,
  Sparkles,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import type { StickerSpec } from '../../shared/sticker';
import {
  exportPackDownload,
  fetchBotStatus,
  publishPackToTelegram,
  simulateBotCommand,
  triggerBlobDownload,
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

const SAMPLE_BOT_COMMANDS = [
  '/raid pepe gif',
  '/flip pepe wif',
  '/mcap wif',
  '/raidpack bonk',
  '/meme pudgy',
  '/vs pudgy bayc',
];

const DEFAULT_TG_COMMANDS = [
  { command: '/raid <ticker|CA> [gif]', description: 'Live memecoin raid sticker or GIF' },
  { command: '/flip <coinA> <coinB>', description: 'Memecoin Flippening VS battle' },
  { command: '/mcap <ticker|CA> [gif]', description: 'MCAP milestone progress flex' },
  { command: '/raidpack <ticker|CA>', description: 'Mint 6-sticker memecoin TG pack' },
  { command: '/meme <nft> [gif]', description: 'Auto-Mood NFT sticker or GIF' },
  { command: '/vs <nftA> <nftB>', description: 'Live NFT Floor Battle VS sticker' },
  { command: '/pack <nft>', description: 'Mint 6-sticker NFT Telegram pack' },
];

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

  // Telegram pack state
  const [tgTitle, setTgTitle] = useState(`${packName.replace(/-/g, ' ')} · SlapFace`);
  const [publishingTg, setPublishingTg] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [publishedPack, setPublishedPack] = useState<TelegramPublishResponse | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Live bot simulator state
  const [commandInput, setCommandInput] = useState('/flip pepe wif');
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
        name: packName || 'slapface_pack',
        title: tgTitle.trim() || 'SlapFace Meme Pack',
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

  const handleDownloadTelegramZip = async () => {
    setDownloadingZip(true);
    setPublishError(null);
    try {
      const slug =
        (tgTitle || packName || 'slapface-pack')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 60) || 'slapface-pack';
      const blob = await exportPackDownload({
        name: slug,
        format: 'webp',
        size: 512,
        stickers: stickersToPublish,
      });
      triggerBlobDownload(blob, `${slug}-telegram.zip`);
      onNotify(`Downloaded ${stickersToPublish.length} Telegram 512px WebP stickers! 📦`);
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'ZIP export failed');
    } finally {
      setDownloadingZip(false);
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

  const botHandle = status?.telegram.botUsername ? `@${status.telegram.botUsername}` : null;
  const tgCommands = status?.telegram.commands ?? DEFAULT_TG_COMMANDS;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card bot-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="sticker-brand-badge" aria-hidden="true">
              <Bot size={16} color="#23202A" />
            </div>
            <div>
              <h2 className="modal-title">SlapFace Bots for Telegram &amp; Discord</h2>
              <div className="modal-sub">
                Add SlapFace to your group chats or export ready-to-add Telegram sticker packs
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
            Telegram
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'discord' ? 'active' : ''}`}
            onClick={() => setTab('discord')}
          >
            Discord
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'test' ? 'active' : ''}`}
            onClick={() => setTab('test')}
          >
            Try Commands Live
          </button>
        </div>

        <div className="modal-body">
          {tab === 'telegram' && (
            <div className="bot-section-stack">
              {status?.telegram.configured && status.telegram.addToGroupUrl && (
                <div className="bot-pack-card">
                  <div className="bot-status-card" style={{ border: 'none', padding: 0 }}>
                    <div>
                      <div className="bot-status-title">
                        Summon Live Memes with {botHandle ?? 'SlapFace Bot'}
                      </div>
                      <div className="bot-status-sub">
                        Drop our official bot into any Telegram chat to summon live memecoin raid
                        stickers (by ticker or CA!), Flippening VS battles, MCAP goals, and instant
                        6-packs.
                      </div>
                    </div>
                    <span className="bot-status-badge ready">LIVE BOT</span>
                  </div>

                  <div className="bot-action-row">
                    <a
                      href={status.telegram.addToGroupUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="toy-btn toy-btn-green"
                    >
                      <Users size={15} aria-hidden="true" />
                      <span>Add {botHandle} to Group</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                    {status.telegram.botUrl && (
                      <a
                        href={status.telegram.botUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="toy-btn toy-btn-sunny"
                      >
                        <MessageCircle size={15} aria-hidden="true" />
                        <span>Open Chat</span>
                      </a>
                    )}
                  </div>

                  <div className="bot-cmd-grid">
                    {tgCommands.map((cmd) => (
                      <div key={cmd.command} className="bot-cmd-card">
                        <code>{cmd.command}</code>
                        <span>{cmd.description}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bot-pack-card">
                <div className="bot-status-card" style={{ border: 'none', padding: 0 }}>
                  <div>
                    <div className="bot-status-title">
                      Export Your {stickersToPublish.length}-Sticker Telegram Pack
                    </div>
                    <div className="bot-status-sub">
                      {status?.telegram.canPublishPack
                        ? `Publishes ${stickersToPublish.length} crisp 512×512 transparent WebP stickers directly to a shareable t.me/addstickers link.`
                        : `Downloads ${stickersToPublish.length} ready-to-upload 512×512 transparent WebP stickers formatted for Telegram's @Stickers bot.`}
                    </div>
                  </div>
                </div>

                {status?.telegram.canPublishPack && (
                  <>
                    <div>
                      <label className="bot-label">Sticker Pack Name</label>
                      <input
                        type="text"
                        className="play-input"
                        value={tgTitle}
                        maxLength={64}
                        onChange={(e) => setTgTitle(e.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      className="toy-btn toy-btn-green"
                      style={{ width: '100%' }}
                      disabled={publishingTg}
                      onClick={() => void handlePublishTelegram()}
                    >
                      <Send size={15} aria-hidden="true" />
                      <span>
                        {publishingTg
                          ? 'Publishing 512px WebP Pack to Telegram…'
                          : `Publish ${stickersToPublish.length} Sticker${stickersToPublish.length === 1 ? '' : 's'} to Telegram`}
                      </span>
                    </button>
                  </>
                )}

                <div className="bot-action-row">
                  <button
                    type="button"
                    className={`toy-btn ${status?.telegram.canPublishPack ? '' : 'toy-btn-berry'}`}
                    disabled={downloadingZip}
                    onClick={() => void handleDownloadTelegramZip()}
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>
                      {downloadingZip
                        ? 'Packaging 512px WebPs…'
                        : `Download Telegram ZIP (${stickersToPublish.length})`}
                    </span>
                  </button>
                  <a
                    href="https://t.me/Stickers"
                    target="_blank"
                    rel="noreferrer"
                    className="toy-btn"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    <span>Open @Stickers</span>
                  </a>
                </div>

                {!status?.telegram.canPublishPack && (
                  <div className="bot-helper-note">
                    Tip: Send <code>/newpack</code> to <strong>@Stickers</strong> and drop the
                    unzipped WebPs in — or type <code>/pack pudgy</code> directly in{' '}
                    <strong>{botHandle ?? 'our Telegram bot'}</strong> for an instant install link!
                  </div>
                )}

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
                      <ExternalLink size={13} aria-hidden="true" />
                      <span>Add Pack</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'discord' && (
            <div className="bot-section-stack">
              <div className="bot-pack-card">
                <div className="bot-status-card" style={{ border: 'none', padding: 0 }}>
                  <div>
                    <div className="bot-status-title">Add SlapFace to Your Discord Server</div>
                    <div className="bot-status-sub">
                      Summon live CoinGecko NFT mood stickers, Floor Battles, and animated GIFs in
                      any channel with native slash commands and 1-click Remix buttons.
                    </div>
                  </div>
                  <span
                    className={`bot-status-badge ${status?.discord.inviteUrl ? 'ready' : 'setup'}`}
                  >
                    {status?.discord.inviteUrl ? 'SLASH BOT' : 'COMING SOON'}
                  </span>
                </div>

                <div className="bot-action-row">
                  {status?.discord.inviteUrl && (
                    <a
                      href={status.discord.inviteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="toy-btn toy-btn-berry"
                    >
                      <Bot size={15} aria-hidden="true" />
                      <span>Add SlapFace to Discord</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    className="toy-btn toy-btn-sunny"
                    onClick={() => setTab('test')}
                  >
                    <Play size={14} aria-hidden="true" />
                    <span>Try Commands Live</span>
                  </button>
                </div>
              </div>

              <div className="bot-cmd-grid">
                {(status?.discord.commands ?? []).map((cmd) => (
                  <div key={cmd.name} className="bot-cmd-card">
                    <code>/{cmd.name}</code>
                    <span>{cmd.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'test' && (
            <div className="bot-section-stack">
              <div className="bot-sim-bar">
                <Terminal size={15} aria-hidden="true" />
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
                  <Play size={13} aria-hidden="true" />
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
                          <Sparkles size={13} aria-hidden="true" />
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
