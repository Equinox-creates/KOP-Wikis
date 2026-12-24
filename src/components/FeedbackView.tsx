import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Bold,
  Check,
  CheckCircle2,
  ChevronDown,
  Code,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Italic,
  Lightbulb,
  Link2,
  List,
  Loader2,
  MessageSquare,
  Paperclip,
  Quote,
  RotateCcw,
  Send,
  ShieldAlert,
  Strikethrough,
  Underline,
  Webhook,
  X,
} from 'lucide-react';
import {
  checkMessageContent,
  type FeedbackCategory,
} from '../lib/contentFilter';
import { sanitizeHref } from '../lib/wikiUtils';

const MAX_LENGTH = 1900;
const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const WEBHOOK_STORAGE_KEY = 'kop-discord-webhook';
const DISCORD_SERVER_URL = 'https://discord.gg/vp3EkW68Se';
const ACCEPTED_TYPES =
  '.png,.jpg,.jpeg,.gif,.webp,.txt,.md,.log,.json,.csv,.pdf';
const ALLOWED_EXT_SET = new Set([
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

function isValidDiscordWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'discord.com' && host !== 'discordapp.com') return false;
    return /^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+/.test(parsed.pathname);
  } catch {
    return false;
  }
}

interface AttachedItem {
  id: string;
  file: File;
  previewUrl: string | null;
}

const CATEGORY_OPTIONS: Array<{
  value: FeedbackCategory;
  label: string;
  description: string;
  placeholder: string;
  buttonLabel: string;
  successTitle: string;
  icon: React.ReactNode;
}> = [
  {
    value: 'FeedBack',
    label: 'FeedBack',
    description: 'Share thoughts, impressions, or general feedback',
    placeholder: 'Share what you found helpful or what could be clearer…',
    buttonLabel: 'Send feedback',
    successTitle: 'Feedback sent',
    icon: <MessageSquare className="h-4 w-4 text-[#0969da] dark:text-[#58a6ff]" />,
  },
  {
    value: 'Error',
    label: 'Error',
    description: 'Report broken links, rendering glitches, or bugs',
    placeholder: 'Describe the error, which page you were viewing, and what happened…',
    buttonLabel: 'Send error report',
    successTitle: 'Error report sent',
    icon: <AlertCircle className="h-4 w-4 text-[#cf222e] dark:text-[#f85149]" />,
  },
  {
    value: 'Suggestion',
    label: 'Suggestion',
    description: 'Propose new features, sections, or improvements',
    placeholder: 'Tell us about your idea for a new KOP command, feature, or guide…',
    buttonLabel: 'Send suggestion',
    successTitle: 'Suggestion sent',
    icon: <Lightbulb className="h-4 w-4 text-[#9a6700] dark:text-[#d29922]" />,
  },
  {
    value: 'Other',
    label: 'Other',
    description: 'Questions, notes, or anything else on your mind',
    placeholder: 'Write your message here…',
    buttonLabel: 'Send message',
    successTitle: 'Message sent',
    icon: <HelpCircle className="h-4 w-4 text-[#596575] dark:text-[#98a6b8]" />,
  },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function FeedbackView() {
  const [category, setCategory] = useState<FeedbackCategory>('FeedBack');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<AttachedItem[]>([]);
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [composerTab, setComposerTab] = useState<'write' | 'preview'>('write');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    payload: string;
    attachmentCount: number;
    title: string;
  } | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [webhookOpen, setWebhookOpen] = useState(false);
  const [showWebhook, setShowWebhook] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState<string>(() => {
    try {
      return window.localStorage.getItem(WEBHOOK_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [fallbackPayload, setFallbackPayload] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const linkPopoverRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeOption =
    CATEGORY_OPTIONS.find((opt) => opt.value === category) || CATEGORY_OPTIONS[0];
  const trimmed = message.trim();
  const remaining = MAX_LENGTH - message.length;

  // Live moderation check (only warn once the user has typed something)
  const moderation = useMemo(
    () => (trimmed ? checkMessageContent(trimmed) : { allowed: true as const }),
    [trimmed],
  );
  const isBlocked = Boolean(trimmed) && !moderation.allowed;

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      attachments.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, [attachments]);

  // Close popovers on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setDropdownOpen(false);
      }
      if (linkPopoverRef.current && !linkPopoverRef.current.contains(target)) {
        setLinkPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        setLinkPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const insertFormat = (before: string, after = '', placeholder = '') => {
    setComposerTab('write');
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = message.slice(start, end) || placeholder;
      const next = (message.slice(0, start) + before + selected + after + message.slice(end)).slice(
        0,
        MAX_LENGTH,
      );
      setMessage(next);
      if (error) setError(null);
      window.requestAnimationFrame(() => {
        el.focus();
        const cursorStart = start + before.length;
        const cursorEnd = cursorStart + selected.length;
        el.setSelectionRange(cursorStart, cursorEnd);
      });
    });
  };

  const handleInsertLink = () => {
    const cleanUrl = linkUrl.trim();
    if (!isSafeHttpUrl(cleanUrl)) {
      setLinkError('Enter a valid http:// or https:// URL.');
      return;
    }
    const label = linkLabel.trim() || cleanUrl;
    insertFormat(`[${label}](${cleanUrl})`, '', '');
    setLinkLabel('');
    setLinkUrl('');
    setLinkError(null);
    setLinkPopoverOpen(false);
  };

  const handleAddFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const nextItems: AttachedItem[] = [];
    let currentCount = attachments.length;

    for (const file of Array.from(fileList)) {
      if (currentCount >= MAX_FILES) {
        setError(`You can attach up to ${MAX_FILES} files per submission.`);
        break;
      }
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (!ALLOWED_EXT_SET.has(ext)) {
        setError(`“${file.name}” isn’t supported. Attach images, PDF, TXT, MD, LOG, JSON, or CSV files.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError(`“${file.name}” exceeds the 5 MB limit.`);
        continue;
      }
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
      nextItems.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
      });
      currentCount++;
    }

    if (nextItems.length > 0) {
      setAttachments((prev) => [...prev, ...nextItems]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleWebhookUrlChange = (value: string) => {
    setWebhookUrl(value);
    if (error) setError(null);
    try {
      const clean = value.trim();
      if (clean) {
        window.localStorage.setItem(WEBHOOK_STORAGE_KEY, clean);
      } else {
        window.localStorage.removeItem(WEBHOOK_STORAGE_KEY);
      }
    } catch {
      // Ignore storage restrictions
    }
  };

  const sendDirectToDiscord = async (
    targetWebhookUrl: string,
    formattedPayload: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    let resp: Response;
    if (attachments.length > 0) {
      const formData = new FormData();
      formData.append(
        'payload_json',
        JSON.stringify({
          content: formattedPayload,
          allowed_mentions: { parse: [] },
        }),
      );
      attachments.forEach((item, index) => {
        formData.append(`files[${index}]`, item.file, item.file.name);
      });
      resp = await fetch(targetWebhookUrl, {
        method: 'POST',
        body: formData,
      });
    } else {
      resp = await fetch(targetWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: formattedPayload,
          allowed_mentions: { parse: [] },
        }),
      });
    }

    if (resp.ok) {
      return { ok: true };
    }
    if (resp.status === 404 || resp.status === 401) {
      return {
        ok: false,
        error: 'That Discord webhook URL is invalid or was deleted.',
      };
    }
    if (resp.status === 429) {
      return {
        ok: false,
        error: 'Discord rate-limited this webhook. Wait a moment and try again.',
      };
    }
    return {
      ok: false,
      error: `Discord rejected the message (HTTP ${resp.status}). Check your webhook URL and attachments.`,
    };
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;

    const check = checkMessageContent(message);
    if (!check.allowed) {
      setError(check.reason || 'Please review your message before sending.');
      return;
    }

    const customWebhook = webhookUrl.trim();
    if (customWebhook && !isValidDiscordWebhookUrl(customWebhook)) {
      setWebhookOpen(true);
      setError(
        'Enter a valid Discord webhook URL (https://discord.com/api/webhooks/ID/TOKEN).',
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFallbackPayload(null);
    const formattedPayload = `**[${category}]**\n* ${trimmed}`;
    try {
      let attachmentCount = attachments.length;

      if (customWebhook) {
        // Discohook-style direct browser delivery to Discord webhook
        const result = await sendDirectToDiscord(customWebhook, formattedPayload);
        if (!result.ok) {
          setWebhookOpen(true);
          setError(result.error || 'Could not send message to Discord.');
          return;
        }
      } else {
        // Try VITE_FEEDBACK_API_URL if set; on GitHub Pages use the Cloudflare Worker
        // endpoint directly; on Cloudflare Workers / AI Studio use same-origin /api/feedback.
        const envEndpoint = (
          import.meta.env.VITE_FEEDBACK_API_URL as string | undefined
        )?.trim();
        const isGithubPages =
          typeof window !== 'undefined' &&
          window.location.hostname.toLowerCase().endsWith('.github.io');
        const endpoint =
          envEndpoint ||
          (isGithubPages
            ? 'https://kop-wikis.ewps.workers.dev/api/feedback'
            : '/api/feedback');
        let resp: Response;
        try {
          if (attachments.length > 0) {
            const formData = new FormData();
            formData.append('type', category);
            formData.append('message', trimmed);
            attachments.forEach((item) => formData.append('files', item.file));
            resp = await fetch(endpoint, {
              method: 'POST',
              body: formData,
            });
          } else {
            resp = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type: category, message: trimmed }),
            });
          }
        } catch {
          setFallbackPayload(formattedPayload);
          setWebhookOpen(true);
          setError(
            'No feedback server is reachable from this static host. Paste a Discord Webhook URL below to send directly (like Discohook), or copy your message and post it in the KOP Discord server.',
          );
          return;
        }

        const contentType = resp.headers.get('content-type') || '';
        if (
          resp.status === 404 ||
          resp.status === 405 ||
          !contentType.includes('application/json')
        ) {
          setFallbackPayload(formattedPayload);
          setWebhookOpen(true);
          setError(
            'Static hosting (like GitHub Pages) has no built-in server to hide a webhook URL. Paste a Discord Webhook URL below to send directly (like Discohook), or copy your message and post it in the KOP Discord server.',
          );
          return;
        }

        const data = (await resp.json()) as {
          ok?: boolean;
          error?: string;
          attachmentCount?: number;
        };
        if (!resp.ok || data.ok === false) {
          setError(data.error || 'Could not send your message right now.');
          return;
        }
        if (typeof data.attachmentCount === 'number') {
          attachmentCount = data.attachmentCount;
        }
      }

      attachments.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
      setCopiedPayload(false);
      setSubmittedInfo({
        payload: formattedPayload,
        attachmentCount,
        title: activeOption.successTitle,
      });
      setMessage('');
      setAttachments([]);
      setComposerTab('write');
    } catch {
      setError(
        'Could not reach Discord right now. Check your connection or copy your message and post it in the KOP Discord server.',
      );
      setFallbackPayload(formattedPayload);
    } finally {
      setSubmitting(false);
    }
  };

  const toolbarButtons: Array<{
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      label: 'Bold',
      icon: <Bold className="h-3.5 w-3.5" />,
      onClick: () => insertFormat('**', '**', 'bold text'),
    },
    {
      label: 'Italic',
      icon: <Italic className="h-3.5 w-3.5" />,
      onClick: () => insertFormat('*', '*', 'italic text'),
    },
    {
      label: 'Underline',
      icon: <Underline className="h-3.5 w-3.5" />,
      onClick: () => insertFormat('__', '__', 'underlined text'),
    },
    {
      label: 'Strikethrough',
      icon: <Strikethrough className="h-3.5 w-3.5" />,
      onClick: () => insertFormat('~~', '~~', 'struck text'),
    },
    {
      label: 'Inline code',
      icon: <Code className="h-3.5 w-3.5" />,
      onClick: () => insertFormat('`', '`', 'code'),
    },
    {
      label: 'Quote',
      icon: <Quote className="h-3.5 w-3.5" />,
      onClick: () => insertFormat('\n> ', '', 'quoted note'),
    },
    {
      label: 'Bullet list',
      icon: <List className="h-3.5 w-3.5" />,
      onClick: () => insertFormat('\n- ', '', 'list item'),
    },
  ];

  // Safely render simple preview including Discord-style __underline__
  const previewMarkdown = `**[${category}]**\n* ${trimmed || 'Your formatted message will appear here.'}`;

  return (
    <div className="mx-auto max-w-3xl space-y-7">
      {/* Page Header */}
      <div className="border-b border-[#e1e6ee] pb-5 dark:border-[#212a36]">
        <h1 className="font-display text-[clamp(1.7rem,2.5vw,2.05rem)] font-bold tracking-tight text-[#11161c] dark:text-[#f0f5fb]">
          Feedback &amp; Support
        </h1>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#5a6575] dark:text-[#92a0b3]">
          Share feedback, report a KOP bot error, or suggest a new command or feature. Format your message, attach links or files, and send it straight to the KOP support center.
        </p>
      </div>

      {/* Main Card */}
      <div className="overflow-hidden rounded-xl border border-[#dce2ec] bg-white dark:border-[#242e3c] dark:bg-[#111720]">
        {submittedInfo ? (
          <div className="space-y-5 p-7 sm:p-8">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f8ed] text-[#1a7f37] dark:bg-[#14301f] dark:text-[#3fb950]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-[#11161c] dark:text-[#f0f5fb]">
                  {submittedInfo.title}
                </h2>
                <p className="mt-1 text-sm text-[#5a6575] dark:text-[#92a0b3]">
                  Thanks for taking the time to write.{' '}
                  {submittedInfo.attachmentCount > 0
                    ? `Delivered to Discord with ${submittedInfo.attachmentCount} attachment${submittedInfo.attachmentCount === 1 ? '' : 's'}.`
                    : 'Your message has been delivered to Discord.'}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-[#e5eaf1] bg-[#f6f8fb] px-4 py-3.5 dark:border-[#1e2733] dark:bg-[#0d1219]">
              <p className="mb-1.5 text-[11.5px] font-medium text-[#647082] dark:text-[#8290a3]">
                Delivered message
              </p>
              <pre className="whitespace-pre-wrap break-words font-mono text-[12.5px] leading-relaxed text-[#1c2430] dark:text-[#dce5f0]">
                {submittedInfo.payload}
              </pre>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSubmittedInfo(null);
                  setError(null);
                  setCopiedPayload(false);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[#d6dde8] bg-white px-4 py-2 text-xs font-medium text-[#171c23] transition-colors hover:bg-[#f3f5f8] dark:border-[#2a3444] dark:bg-[#151c25] dark:text-[#e6edf6] dark:hover:bg-[#1d2633]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Send another submission</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(submittedInfo.payload)
                    .then(() => setCopiedPayload(true))
                    .catch(() => {});
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6dde8] bg-white px-3.5 py-2 text-xs font-medium text-[#465161] transition-colors hover:bg-[#f3f5f8] hover:text-[#11161c] dark:border-[#2a3444] dark:bg-[#151c25] dark:text-[#c7d2e0] dark:hover:bg-[#1d2633]"
              >
                {copiedPayload ? (
                  <Check className="h-3.5 w-3.5 text-[#1a7f37] dark:text-[#3fb950]" />
                ) : null}
                <span>{copiedPayload ? 'Copied' : 'Copy message'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="divide-y divide-[#eaeef4] dark:divide-[#1e2733]"
          >
            <div className="space-y-6 p-6 sm:p-7">
              {/* Category Dropdown */}
              <div ref={dropdownRef} className="relative">
                <label
                  htmlFor="feedback-category-trigger"
                  className="mb-2 block text-xs font-semibold text-[#3b4554] dark:text-[#b6c2d2]"
                >
                  Category
                </label>
                <button
                  id="feedback-category-trigger"
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={dropdownOpen}
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border bg-white px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0969da] dark:bg-[#0d1219] dark:focus-visible:outline-[#58a6ff] ${
                    dropdownOpen
                      ? 'border-[#0969da] ring-2 ring-[#0969da]/15 dark:border-[#58a6ff] dark:ring-[#58a6ff]/15'
                      : 'border-[#d6dde8] hover:border-[#b8c4d4] dark:border-[#2a3444] dark:hover:border-[#39475c]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0">{activeOption.icon}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#11161c] dark:text-[#f0f5fb]">
                        {activeOption.label}
                      </span>
                      <span className="block truncate text-xs text-[#647082] dark:text-[#8694a8]">
                        {activeOption.description}
                      </span>
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#6d798b] transition-transform duration-150 ${
                      dropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {dropdownOpen && (
                  <ul
                    role="listbox"
                    aria-label="Submission category"
                    className="absolute left-0 right-0 z-20 mt-1.5 overflow-hidden rounded-lg border border-[#d6dde8] bg-white p-1.5 shadow-xl dark:border-[#2a3444] dark:bg-[#151c26]"
                  >
                    {CATEGORY_OPTIONS.map((option) => {
                      const selected = option.value === category;
                      return (
                        <li key={option.value} role="option" aria-selected={selected}>
                          <button
                            type="button"
                            onClick={() => {
                              setCategory(option.value);
                              setDropdownOpen(false);
                              setError(null);
                            }}
                            className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                              selected
                                ? 'bg-[#eff4fb] dark:bg-[#1d2a3d]'
                                : 'hover:bg-[#f5f7fa] dark:hover:bg-[#1b2431]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span className="shrink-0">{option.icon}</span>
                              <span className="min-w-0">
                                <span className="block text-sm font-medium text-[#11161c] dark:text-[#edf2f8]">
                                  {option.label}
                                </span>
                                <span className="block truncate text-xs text-[#647082] dark:text-[#8694a8]">
                                  {option.description}
                                </span>
                              </span>
                            </span>
                            {selected && (
                              <Check className="h-4 w-4 shrink-0 text-[#0969da] dark:text-[#58a6ff]" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Rich Message Composer */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label
                    htmlFor="feedback-message"
                    className="text-xs font-semibold text-[#3b4554] dark:text-[#b6c2d2]"
                  >
                    Message
                  </label>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      remaining < 100
                        ? 'text-[#cf222e] dark:text-[#f85149]'
                        : 'text-[#6d798b] dark:text-[#7e8ca0]'
                    }`}
                  >
                    {message.length} / {MAX_LENGTH}
                  </span>
                </div>

                <div
                  className={`overflow-visible rounded-lg border transition-colors ${
                    isBlocked
                      ? 'border-[#cf222e]/60 dark:border-[#f85149]/55'
                      : 'border-[#d6dde8] focus-within:border-[#0969da] focus-within:ring-2 focus-within:ring-[#0969da]/15 dark:border-[#2a3444] dark:focus-within:border-[#58a6ff] dark:focus-within:ring-[#58a6ff]/15'
                  } bg-white dark:bg-[#0d1219]`}
                >
                  {/* Composer Top Bar: Write / Preview + Formatting Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5eaf1] bg-[#f7f9fc] px-2.5 py-2 rounded-t-lg dark:border-[#1e2733] dark:bg-[#141b25]">
                    <div className="inline-flex rounded-md bg-[#e9edf4] p-0.5 dark:bg-[#0d1219]">
                      {(['write', 'preview'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setComposerTab(tab)}
                          className={`rounded px-2.5 py-1 text-[11.5px] font-medium capitalize transition-colors ${
                            composerTab === tab
                              ? 'bg-white text-[#11161c] shadow-sm dark:bg-[#222d3c] dark:text-[#f0f5fb]'
                              : 'text-[#5a6575] hover:text-[#11161c] dark:text-[#8c9aad] dark:hover:text-[#edf2f8]'
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-0.5">
                      {toolbarButtons.map((btn) => (
                        <button
                          key={btn.label}
                          type="button"
                          title={btn.label}
                          aria-label={btn.label}
                          onClick={btn.onClick}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#525e6f] transition-colors hover:bg-[#e5eaf1] hover:text-[#11161c] dark:text-[#94a2b5] dark:hover:bg-[#222c3a] dark:hover:text-[#f0f5fb]"
                        >
                          {btn.icon}
                        </button>
                      ))}

                      <span
                        aria-hidden="true"
                        className="mx-1 h-4 w-px bg-[#dce2ec] dark:bg-[#263140]"
                      />

                      {/* Attach Link Popover */}
                      <div ref={linkPopoverRef} className="relative">
                        <button
                          type="button"
                          title="Attach link"
                          aria-label="Attach link"
                          aria-expanded={linkPopoverOpen}
                          onClick={() => {
                            setLinkPopoverOpen((prev) => !prev);
                            setLinkError(null);
                          }}
                          className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium transition-colors ${
                            linkPopoverOpen
                              ? 'bg-[#e3edfc] text-[#0969da] dark:bg-[#1e2d44] dark:text-[#6cb6ff]'
                              : 'text-[#525e6f] hover:bg-[#e5eaf1] hover:text-[#11161c] dark:text-[#94a2b5] dark:hover:bg-[#222c3a] dark:hover:text-[#f0f5fb]'
                          }`}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Link</span>
                        </button>

                        {linkPopoverOpen && (
                          <div className="absolute right-0 z-30 mt-2 w-72 rounded-lg border border-[#d6dde8] bg-white p-3.5 shadow-xl dark:border-[#2a3444] dark:bg-[#151c26]">
                            <p className="mb-2.5 text-xs font-semibold text-[#11161c] dark:text-[#f0f5fb]">
                              Insert link
                            </p>
                            <div className="space-y-2.5">
                              <input
                                type="url"
                                value={linkUrl}
                                onChange={(e) => {
                                  setLinkUrl(e.target.value);
                                  if (linkError) setLinkError(null);
                                }}
                                placeholder="https://example.com"
                                className="w-full rounded-md border border-[#d6dde8] bg-white px-2.5 py-1.5 text-xs text-[#171c23] placeholder:text-[#828e9f] focus:border-[#0969da] focus:outline-none dark:border-[#2a3444] dark:bg-[#0d1219] dark:text-[#e6edf6] dark:focus:border-[#58a6ff]"
                              />
                              <input
                                type="text"
                                value={linkLabel}
                                onChange={(e) => setLinkLabel(e.target.value)}
                                placeholder="Label (optional)"
                                className="w-full rounded-md border border-[#d6dde8] bg-white px-2.5 py-1.5 text-xs text-[#171c23] placeholder:text-[#828e9f] focus:border-[#0969da] focus:outline-none dark:border-[#2a3444] dark:bg-[#0d1219] dark:text-[#e6edf6] dark:focus:border-[#58a6ff]"
                              />
                              {linkError && (
                                <p className="text-[11px] text-[#cf222e] dark:text-[#f85149]">
                                  {linkError}
                                </p>
                              )}
                              <div className="flex justify-end gap-1.5 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => setLinkPopoverOpen(false)}
                                  className="rounded px-2.5 py-1 text-[11px] font-medium text-[#5a6575] hover:bg-[#eef2f7] dark:text-[#98a6b8] dark:hover:bg-[#1e2734]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={handleInsertLink}
                                  className="rounded bg-[#0969da] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#085ec4] dark:bg-[#238636] dark:hover:bg-[#2ea043]"
                                >
                                  Insert
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Attach File Button */}
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept={ACCEPTED_TYPES}
                        onChange={(e) => handleAddFiles(e.target.files)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        title="Attach file (up to 3 files, 5 MB each)"
                        aria-label="Attach file"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={attachments.length >= MAX_FILES}
                        className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium text-[#525e6f] transition-colors hover:bg-[#e5eaf1] hover:text-[#11161c] disabled:cursor-not-allowed disabled:opacity-45 dark:text-[#94a2b5] dark:hover:bg-[#222c3a] dark:hover:text-[#f0f5fb]"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Attach</span>
                      </button>
                    </div>
                  </div>

                  {/* Write or Preview Pane */}
                  {composerTab === 'write' ? (
                    <textarea
                      ref={textareaRef}
                      id="feedback-message"
                      value={message}
                      maxLength={MAX_LENGTH}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        if (error) setError(null);
                      }}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                          e.preventDefault();
                          void handleSubmit();
                        }
                      }}
                      rows={7}
                      placeholder={activeOption.placeholder}
                      className="w-full resize-y rounded-b-lg bg-transparent px-4 py-3.5 text-[16px] leading-relaxed text-[#171c23] placeholder:text-[#828e9f] focus:outline-none sm:text-sm dark:text-[#e6edf6] dark:placeholder:text-[#5d6c80]"
                    />
                  ) : (
                    <div className="min-h-[178px] rounded-b-lg px-4 py-3.5">
                      <div className="folio-prose !max-w-none !text-sm !leading-relaxed">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          urlTransform={(url) => sanitizeHref(url)}
                          components={{
                            a: ({ href = '', children }) => (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {children}
                              </a>
                            ),
                            p: ({ children }) => <p className="!mb-1.5">{children}</p>,
                            ul: ({ children }) => <ul className="!mb-1.5">{children}</ul>,
                          }}
                        >
                          {previewMarkdown}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Spam / Slang Guard Warning */}
                {isBlocked && (
                  <div
                    role="alert"
                    className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#f0c7c9] bg-[#fff5f5] px-3 py-2 text-xs text-[#b42318] dark:border-[#5b2429] dark:bg-[#261215] dark:text-[#f97066]"
                  >
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{moderation.reason}</span>
                  </div>
                )}

                {/* Attached Files Strip */}
                {attachments.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {attachments.map((item) => (
                      <div
                        key={item.id}
                        className="flex max-w-full items-center gap-2.5 rounded-lg border border-[#dce2ec] bg-[#f7f9fc] p-2 pr-2.5 dark:border-[#242e3c] dark:bg-[#141b25]"
                      >
                        {item.previewUrl ? (
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="h-9 w-9 shrink-0 rounded object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[#e6ecf4] text-[#465161] dark:bg-[#1f2937] dark:text-[#9cb0c9]">
                            <FileText className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="max-w-[180px] truncate text-xs font-medium text-[#171c23] dark:text-[#e6edf6]">
                            {item.file.name}
                          </p>
                          <p className="text-[11px] tabular-nums text-[#687587] dark:text-[#8290a3]">
                            {formatFileSize(item.file.size)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(item.id)}
                          aria-label={`Remove ${item.file.name}`}
                          className="ml-1 rounded p-1 text-[#687587] hover:bg-[#e5eaf1] hover:text-[#11161c] dark:text-[#8290a3] dark:hover:bg-[#222c3a] dark:hover:text-[#f0f5fb]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <p className="mt-2 text-[11.5px] text-[#6d798b] dark:text-[#7e8ca0]">
                  Supports up to 3 attachments (images, PDF, TXT, MD, LOG, JSON, CSV · 5 MB max each). Spam and abusive slang are blocked automatically.
                </p>
              </div>

              {/* Optional Discohook-style direct Discord Webhook URL */}
              <div className="border-t border-[#eaeef4] pt-4 dark:border-[#1e2733]">
                <button
                  type="button"
                  onClick={() => setWebhookOpen((prev) => !prev)}
                  aria-expanded={webhookOpen}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#4e5a6b] transition-colors hover:text-[#11161c] dark:text-[#92a0b3] dark:hover:text-[#f0f5fb]"
                >
                  <Webhook className="h-3.5 w-3.5 text-[#0969da] dark:text-[#58a6ff]" />
                  <span>
                    {webhookUrl.trim()
                      ? 'Discord Webhook URL configured'
                      : 'Discord Webhook URL (direct send, optional)'}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${
                      webhookOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {webhookOpen && (
                  <div className="mt-3 space-y-2 rounded-lg border border-[#e3e8f0] bg-[#f7f9fc] p-3.5 dark:border-[#222c3a] dark:bg-[#0d1219]">
                    <label
                      htmlFor="discord-webhook-url"
                      className="block text-[11.5px] font-medium text-[#465161] dark:text-[#b6c2d2]"
                    >
                      Paste a Discord Webhook URL to post directly from your browser
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="discord-webhook-url"
                        type={showWebhook ? 'text' : 'password'}
                        value={webhookUrl}
                        onChange={(e) => handleWebhookUrlChange(e.target.value)}
                        placeholder="https://discord.com/api/webhooks/..."
                        autoComplete="off"
                        spellCheck={false}
                        className="min-w-0 flex-1 rounded-md border border-[#d6dde8] bg-white px-3 py-2 font-mono text-[16px] text-[#171c23] placeholder:text-[#828e9f] focus:border-[#0969da] focus:outline-none sm:text-xs dark:border-[#2a3444] dark:bg-[#131a24] dark:text-[#e6edf6] dark:focus:border-[#58a6ff]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWebhook((prev) => !prev)}
                        aria-label={showWebhook ? 'Hide webhook URL' : 'Show webhook URL'}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#d6dde8] bg-white text-[#525e6f] transition-colors hover:bg-[#eef2f7] hover:text-[#11161c] dark:border-[#2a3444] dark:bg-[#131a24] dark:text-[#94a2b5] dark:hover:bg-[#1d2633] dark:hover:text-[#f0f5fb]"
                      >
                        {showWebhook ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {webhookUrl && (
                        <button
                          type="button"
                          onClick={() => handleWebhookUrlChange('')}
                          className="shrink-0 rounded-md border border-[#d6dde8] bg-white px-2.5 py-2 text-[11.5px] font-medium text-[#525e6f] transition-colors hover:bg-[#eef2f7] hover:text-[#cf222e] dark:border-[#2a3444] dark:bg-[#131a24] dark:text-[#94a2b5] dark:hover:bg-[#1d2633] dark:hover:text-[#f85149]"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#6d798b] dark:text-[#7e8ca0]">
                      Saved only in this browser&apos;s local storage—just like Discohook. Messages and attachments go straight to Discord with no sign-in required.
                    </p>
                  </div>
                )}
              </div>

              {error && !isBlocked && (
                <div
                  role="alert"
                  className="space-y-2.5 rounded-lg border border-[#f0c7c9] bg-[#fff5f5] px-3.5 py-3 text-xs leading-relaxed text-[#b42318] dark:border-[#5b2429] dark:bg-[#261215] dark:text-[#f97066]"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                  {fallbackPayload && (
                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(fallbackPayload)
                            .then(() => setCopiedPayload(true))
                            .catch(() => {});
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#d6dde8] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#171c23] transition-colors hover:bg-[#f3f5f8] dark:border-[#2a3444] dark:bg-[#151c25] dark:text-[#e6edf6] dark:hover:bg-[#1d2633]"
                      >
                        {copiedPayload ? (
                          <Check className="h-3.5 w-3.5 text-[#1a7f37] dark:text-[#3fb950]" />
                        ) : null}
                        <span>{copiedPayload ? 'Copied!' : 'Copy formatted message'}</span>
                      </button>
                      <a
                        href={DISCORD_SERVER_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#0969da] px-3 py-1.5 text-[11.5px] font-medium text-white transition-colors hover:bg-[#085ec4] dark:bg-[#238636] dark:hover:bg-[#2ea043]"
                      >
                        <span>Open KOP Discord</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f7f9fc] px-6 py-4 sm:px-7 dark:bg-[#0f141c]">
              <div className="flex items-center gap-2 text-[11.5px] text-[#647082] dark:text-[#8290a3]">
                <span className="font-mono">⌘↵</span>
                <span>to send</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">[{category}]</span>
              </div>
              <button
                type="submit"
                disabled={submitting || !trimmed || isBlocked}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  category === 'Error'
                    ? 'bg-[#cf222e] hover:bg-[#b51d28] dark:bg-[#da3633] dark:hover:bg-[#e5534b]'
                    : 'bg-[#0969da] hover:bg-[#085ec4] dark:bg-[#238636] dark:hover:bg-[#2ea043]'
                }`}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{submitting ? 'Sending…' : activeOption.buttonLabel}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      <p className="px-1 text-center text-[11.5px] leading-relaxed text-[#6d798b] dark:text-[#7e8ca0]">
        Your message will be checked and taken seriously. Spam messages will not be accepted and will be deleted from the support center. Every message will be reviewed as a message for the bot.
      </p>
    </div>
  );
}
