import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
} from 'lucide-react';

type FeedbackType = 'FeedBack' | 'Error';

const MAX_LENGTH = 1900;

const CATEGORY_OPTIONS: Array<{
  value: FeedbackType;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = [
  {
    value: 'FeedBack',
    label: 'FeedBack',
    description: 'Suggestions, documentation improvements, or ideas',
    icon: <MessageSquare className="h-4 w-4 text-[#0969da] dark:text-[#58a6ff]" />,
  },
  {
    value: 'Error',
    label: 'Error',
    description: 'Broken links, rendering glitches, or typos',
    icon: <AlertCircle className="h-4 w-4 text-[#cf222e] dark:text-[#f85149]" />,
  },
];

export function FeedbackView() {
  const [category, setCategory] = useState<FeedbackType>('FeedBack');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedPayload, setSubmittedPayload] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const activeOption =
    CATEGORY_OPTIONS.find((opt) => opt.value === category) || CATEGORY_OPTIONS[0];
  const trimmed = message.trim();
  const formattedPreview = `**[${category}]**\n* ${trimmed || 'Your message will appear here'}`;
  const remaining = MAX_LENGTH - message.length;

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;
    if (!trimmed) {
      setError('Please write a message before submitting.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: category, message: trimmed }),
      });

      const contentType = resp.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? ((await resp.json()) as { ok?: boolean; error?: string; formatted?: string })
        : null;

      if (!resp.ok || !data?.ok) {
        setError(
          data?.error ||
            'Could not send your message right now. Please try again in a moment.',
        );
        return;
      }

      setSubmittedPayload(data.formatted || `**[${category}]**\n* ${trimmed}`);
      setMessage('');
    } catch {
      setError('Network error while sending your message. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-7">
      {/* Page Heading */}
      <div className="border-b border-[#e1e6ee] pb-5 dark:border-[#212a36]">
        <h1 className="font-display text-[clamp(1.65rem,2.4vw,2rem)] font-bold tracking-tight text-[#11161c] dark:text-[#f0f5fb]">
          Feedback &amp; Errors
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#5a6575] dark:text-[#92a0b3]">
          Choose a category and write your note below. Submissions are formatted cleanly and sent straight to the project Discord channel.
        </p>
      </div>

      {/* Main Submission Surface */}
      <div className="overflow-hidden rounded-xl border border-[#dce2ec] bg-white dark:border-[#242e3c] dark:bg-[#111720]">
        {submittedPayload ? (
          <div className="space-y-5 p-7 sm:p-8">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f8ed] text-[#1a7f37] dark:bg-[#14301f] dark:text-[#3fb950]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-[#11161c] dark:text-[#f0f5fb]">
                  {category === 'Error' ? 'Error report sent' : 'Feedback sent'}
                </h2>
                <p className="mt-1 text-sm text-[#5a6575] dark:text-[#92a0b3]">
                  Thank you for helping improve this wiki. Your message has been delivered.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-[#e5eaf1] bg-[#f6f8fb] px-4 py-3.5 dark:border-[#1e2733] dark:bg-[#0d1219]">
              <p className="mb-1.5 text-[11.5px] font-medium text-[#647082] dark:text-[#8290a3]">
                Message delivered
              </p>
              <pre className="whitespace-pre-wrap break-words font-mono text-[12.5px] leading-relaxed text-[#1c2430] dark:text-[#dce5f0]">
                {submittedPayload}
              </pre>
            </div>

            <button
              type="button"
              onClick={() => {
                setSubmittedPayload(null);
                setError(null);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#d6dde8] bg-white px-4 py-2 text-xs font-medium text-[#171c23] transition-colors hover:bg-[#f3f5f8] dark:border-[#2a3444] dark:bg-[#151c25] dark:text-[#e6edf6] dark:hover:bg-[#1d2633]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Send another submission</span>
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="divide-y divide-[#eaeef4] dark:divide-[#1e2733]">
            <div className="space-y-6 p-6 sm:p-7">
              {/* Polished Dropdown Selector */}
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
                    className="absolute left-0 right-0 z-20 mt-1.5 overflow-hidden rounded-lg border border-[#d6dde8] bg-white p-1.5 shadow-lg dark:border-[#2a3444] dark:bg-[#151c26]"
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

              {/* Message Textarea */}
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
                <textarea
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
                  rows={6}
                  placeholder={
                    category === 'FeedBack'
                      ? 'Share what you found helpful or what you would like to see improved…'
                      : 'Describe the error, which page you were viewing, and what you expected to happen…'
                  }
                  className="w-full resize-y rounded-lg border border-[#d6dde8] bg-white px-3.5 py-3 text-sm leading-relaxed text-[#171c23] placeholder:text-[#828e9f] transition-colors focus:border-[#0969da] focus:outline-none focus:ring-2 focus:ring-[#0969da]/15 dark:border-[#2a3444] dark:bg-[#0d1219] dark:text-[#e6edf6] dark:placeholder:text-[#5d6c80] dark:focus:border-[#58a6ff] dark:focus:ring-[#58a6ff]/15"
                />
              </div>

              {/* Formatted Discord Output Preview */}
              <div className="rounded-lg border border-[#e5eaf1] bg-[#f7f9fc] px-4 py-3 dark:border-[#1e2733] dark:bg-[#0d1219]">
                <p className="mb-1.5 text-[11.5px] font-medium text-[#647082] dark:text-[#8290a3]">
                  Formatted message preview
                </p>
                <div className="space-y-0.5 text-[13px] leading-relaxed text-[#242e3c] dark:text-[#d8e1ec]">
                  <p className="font-semibold text-[#11161c] dark:text-[#f0f5fb]">
                    [{category}]
                  </p>
                  <p className={`whitespace-pre-wrap break-words ${trimmed ? '' : 'text-[#828e9f] dark:text-[#637082]'}`}>
                    • {trimmed || 'Your message will appear here'}
                  </p>
                </div>
                <p className="mt-2 font-mono text-[10.5px] text-[#7a8697] dark:text-[#6e7d91]">
                  Raw: {formattedPreview.replace(/\n/g, ' \\n ')}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-[#f0c7c9] bg-[#fff5f5] px-3.5 py-2.5 text-xs leading-relaxed text-[#b42318] dark:border-[#5b2429] dark:bg-[#261215] dark:text-[#f97066]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* Submit Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f7f9fc] px-6 py-4 sm:px-7 dark:bg-[#0f141c]">
              <span className="font-mono text-[11px] text-[#6d798b] dark:text-[#7e8ca0]">
                Press ⌘↵ to send
              </span>
              <button
                type="submit"
                disabled={submitting || !trimmed}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap shrink-0 ${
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
                <span>
                  {submitting
                    ? 'Sending…'
                    : category === 'Error'
                      ? 'Send error report'
                      : 'Send feedback'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
