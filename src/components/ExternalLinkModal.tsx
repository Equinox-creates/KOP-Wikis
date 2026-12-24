import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, X } from 'lucide-react';

interface ExternalLinkModalProps {
  url: string | null;
  onClose: () => void;
}

export function ExternalLinkModal({ url, onClose }: ExternalLinkModalProps) {
  const isOpen = Boolean(url);
  // Keep last URL rendered during exit transition so content doesn't flash empty
  const [renderedUrl, setRenderedUrl] = useState<string>('');

  useEffect(() => {
    if (url) {
      setRenderedUrl(url);
    }
  }, [url]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  let hostname = '';
  try {
    if (renderedUrl) {
      hostname = new URL(renderedUrl).hostname.replace(/^www\./i, '');
    }
  } catch {
    hostname = '';
  }

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 flex items-center justify-center px-4 py-6 ${
        isOpen ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Animated Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-[#0c1016]/55 backdrop-blur-[2px] transition-opacity duration-250 ease-out ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Animated Modal Dialog */}
      <div
        role="dialog"
        aria-modal={isOpen}
        aria-labelledby="external-link-title"
        className={`relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-[#d6dde8] bg-white shadow-2xl transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform dark:border-[#283344] dark:bg-[#121821] ${
          isOpen
            ? 'translate-y-0 scale-100 opacity-100'
            : 'translate-y-3 scale-95 opacity-0'
        }`}
      >
        <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-4">
          <div>
            <h2
              id="external-link-title"
              className="font-display text-lg font-semibold tracking-tight text-[#11161c] dark:text-[#f0f5fb]"
            >
              Leave KOP Wiki?
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#5a6575] dark:text-[#92a0b3]">
              You are about to open an external website in a new tab.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#687587] transition-colors hover:bg-[#eef2f7] hover:text-[#11161c] dark:text-[#8694a8] dark:hover:bg-[#1d2633] dark:hover:text-[#f0f5fb]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 pb-5">
          <div className="rounded-xl border border-[#e3e8f0] bg-[#f7f9fc] px-4 py-3 dark:border-[#202937] dark:bg-[#0d1219]">
            {hostname && (
              <div className="mb-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#3b4554] dark:text-[#c7d2e0]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1a7f37] dark:text-[#3fb950]" />
                <span>{hostname}</span>
              </div>
            )}
            <p className="break-all font-mono text-[12px] leading-relaxed text-[#525e6f] dark:text-[#94a2b5]">
              {renderedUrl}
            </p>
          </div>
          <p className="mt-2.5 text-[11.5px] text-[#6d798b] dark:text-[#7e8ca0]">
            Always make sure you trust external links before sharing any personal information.
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#eaeef4] bg-[#f7f9fc] px-6 py-4 sm:flex-row sm:justify-end dark:border-[#1e2733] dark:bg-[#0f141c]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#d6dde8] bg-white px-4 py-2 text-xs font-medium text-[#3b4554] transition-colors active:scale-95 hover:bg-[#eef2f7] hover:text-[#11161c] sm:min-h-0 dark:border-[#2a3444] dark:bg-[#151c25] dark:text-[#c7d2e0] dark:hover:bg-[#1d2633] dark:hover:text-[#f0f5fb]"
          >
            Cancel
          </button>
          <a
            href={renderedUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            data-external-confirmed="true"
            onClick={() => onClose()}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0969da] px-4 py-2 text-xs font-semibold text-white transition-colors active:scale-95 hover:bg-[#085ec4] sm:min-h-0 dark:bg-[#238636] dark:hover:bg-[#2ea043]"
          >
            <span>Open link</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
