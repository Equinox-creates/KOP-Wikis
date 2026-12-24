const ALLOWED_TYPES = new Set(['FeedBack', 'Error', 'Suggestion', 'Other']);
const MAX_MESSAGE_LENGTH = 1900;
const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'txt',
  'md',
  'log',
  'json',
  'csv',
  'pdf',
]);

function isValidDiscordWebhook(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'discord.com' && host !== 'discordapp.com') return false;
    return /^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+/.test(parsed.pathname);
  } catch {
    return false;
  }
}

function getAllowedOrigins(request, env) {
  const configured = (
    env.ALLOWED_ORIGIN ||
    'https://equinox-creates.github.io,https://kop-wikis.ewps.workers.dev'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  try {
    const selfOrigin = new URL(request.url).origin;
    if (selfOrigin && !configured.includes(selfOrigin)) {
      configured.push(selfOrigin);
    }
  } catch {
    // Ignore malformed request URL
  }
  return configured;
}

function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowedList = getAllowedOrigins(request, env);
  const allowOrigin = allowedList.includes(origin) ? origin : allowedList[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(body, status, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

function sanitizeFileName(name) {
  const clean = String(name || 'attachment').replace(/[^a-zA-Z0-9._-]/g, '_');
  return clean.slice(0, 100) || 'attachment';
}

async function handleFeedback(request, env) {
  const corsHeaders = getCorsHeaders(request, env);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, corsHeaders);
  }

  const webhookUrl = (env.DISCORD_WEBHOOK_URL || '').trim();
  if (!webhookUrl) {
    return jsonResponse(
      {
        ok: false,
        error: 'DISCORD_WEBHOOK_URL secret is not configured in Cloudflare.',
      },
      503,
      corsHeaders,
    );
  }

  if (!isValidDiscordWebhook(webhookUrl)) {
    return jsonResponse(
      { ok: false, error: 'Configured webhook URL is invalid.' },
      500,
      corsHeaders,
    );
  }

  const origin = request.headers.get('Origin') || '';
  const allowedList = getAllowedOrigins(request, env);
  if (origin && !allowedList.includes(origin)) {
    return jsonResponse({ ok: false, error: 'Origin not allowed.' }, 403, corsHeaders);
  }

  const contentType = request.headers.get('Content-Type') || '';
  let type = '';
  let rawMessage = '';
  const files = [];

  try {
    if (contentType.includes('multipart/form-data')) {
      const incomingForm = await request.formData();
      type = String(incomingForm.get('type') || '');
      rawMessage = String(incomingForm.get('message') || '');
      for (const value of incomingForm.getAll('files')) {
        if (value instanceof File) {
          files.push(value);
        }
      }
    } else {
      const body = await request.json();
      type = typeof body?.type === 'string' ? body.type : '';
      rawMessage = typeof body?.message === 'string' ? body.message : '';
    }
  } catch {
    return jsonResponse(
      { ok: false, error: 'Invalid request body.' },
      400,
      corsHeaders,
    );
  }

  const message = rawMessage.trim();
  if (!ALLOWED_TYPES.has(type)) {
    return jsonResponse(
      { ok: false, error: 'Please select FeedBack, Error, Suggestion, or Other.' },
      400,
      corsHeaders,
    );
  }

  if (message.length < 3 || message.length > MAX_MESSAGE_LENGTH) {
    return jsonResponse(
      {
        ok: false,
        error: `Message must be between 3 and ${MAX_MESSAGE_LENGTH} characters.`,
      },
      400,
      corsHeaders,
    );
  }

  if (files.length > MAX_FILES) {
    return jsonResponse(
      { ok: false, error: `You can attach up to ${MAX_FILES} files.` },
      400,
      corsHeaders,
    );
  }

  for (const file of files) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return jsonResponse(
        { ok: false, error: `Unsupported file type: ${file.name}` },
        400,
        corsHeaders,
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      return jsonResponse(
        { ok: false, error: `${file.name} exceeds the 5 MB limit.` },
        400,
        corsHeaders,
      );
    }
  }

  const formattedContent = `**[${type}]**\n* ${message}`;

  try {
    let discordResp;
    if (files.length > 0) {
      const outForm = new FormData();
      outForm.append(
        'payload_json',
        JSON.stringify({
          content: formattedContent,
          allowed_mentions: { parse: [] },
        }),
      );
      files.forEach((file, index) => {
        outForm.append(`files[${index}]`, file, sanitizeFileName(file.name));
      });
      discordResp = await fetch(webhookUrl, {
        method: 'POST',
        body: outForm,
      });
    } else {
      discordResp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: formattedContent,
          allowed_mentions: { parse: [] },
        }),
      });
    }

    if (!discordResp.ok) {
      return jsonResponse(
        {
          ok: false,
          error: 'Discord could not accept the message right now.',
        },
        502,
        corsHeaders,
      );
    }

    return jsonResponse(
      {
        ok: true,
        formatted: formattedContent,
        attachmentCount: files.length,
      },
      200,
      corsHeaders,
    );
  } catch {
    return jsonResponse(
      { ok: false, error: 'Could not reach Discord webhook.' },
      500,
      corsHeaders,
    );
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isFeedbackRoute = url.pathname === '/api/feedback' || url.pathname === '/api/feedback/';

    if (isFeedbackRoute || !env.ASSETS) {
      return handleFeedback(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
