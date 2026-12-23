import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

const ALLOWED_FEEDBACK_TYPES = new Set(['FeedBack', 'Error']);
const MAX_MESSAGE_LENGTH = 1900;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX = 10;
const submissionTimestamps = new Map<string, number[]>();

function isValidDiscordWebhook(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'discord.com' && host !== 'discordapp.com') return false;
    return parsed.pathname.startsWith('/api/webhooks/');
  } catch {
    return false;
  }
}

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const recent = (submissionTimestamps.get(clientKey) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  if (recent.length >= RATE_LIMIT_MAX) {
    submissionTimestamps.set(clientKey, recent);
    return false;
  }
  recent.push(now);
  submissionTimestamps.set(clientKey, recent);
  return true;
}

app.post('/api/feedback', async (req, res) => {
  const webhookUrl = process.env['DISCORD_WEBHOOK_URL']?.trim();
  if (!webhookUrl) {
    res.status(503).json({
      error: 'DISCORD_WEBHOOK_URL is not configured yet. Add it in Settings > Secrets to enable submissions.',
    });
    return;
  }

  if (!isValidDiscordWebhook(webhookUrl)) {
    res.status(500).json({ error: 'Configured webhook URL is invalid.' });
    return;
  }

  const clientKey = req.ip || 'unknown';
  if (!checkRateLimit(clientKey)) {
    res.status(429).json({
      error: 'Too many submissions in a short time. Please wait a few minutes and try again.',
    });
    return;
  }

  const body = req.body as { type?: unknown; message?: unknown };
  const type = typeof body?.type === 'string' ? body.type : '';
  const rawMessage = typeof body?.message === 'string' ? body.message : '';
  const message = rawMessage.trim();

  if (!ALLOWED_FEEDBACK_TYPES.has(type)) {
    res.status(400).json({ error: 'Please select either FeedBack or Error.' });
    return;
  }

  if (!message) {
    res.status(400).json({ error: 'Please write a message before submitting.' });
    return;
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    res.status(400).json({
      error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
    });
    return;
  }

  const formattedContent = `**[${type}]**\n* ${message}`;

  try {
    const discordResp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: formattedContent,
        allowed_mentions: { parse: [] },
      }),
    });

    if (!discordResp.ok) {
      res.status(502).json({
        error: 'Discord could not accept the message right now. Please try again later.',
      });
      return;
    }

    res.json({ ok: true, formatted: formattedContent });
  } catch (err) {
    console.error('Feedback webhook error:', err);
    res.status(500).json({
      error: 'Could not reach Discord webhook. Please check your connection and try again.',
    });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    // Serve a zero-WebSocket /@vite/client shim since HMR is disabled in this environment.
    // Keeps CSS injection and module hot contexts working without WebSocket errors.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (!url.startsWith('/') && !url.startsWith('.'))) return url;
  const idx = url.indexOf('#');
  const hash = idx >= 0 ? url.slice(idx) : '';
  const withoutHash = idx >= 0 ? url.slice(0, idx) : url;
  const sep = withoutHash.includes('?') ? '&' : '?';
  return withoutHash + sep + queryToInject + hash;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env['DISABLE_HMR'] === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Folio server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
