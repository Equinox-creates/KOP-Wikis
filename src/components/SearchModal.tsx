import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, FileText, Search, X } from 'lucide-react';
import type { WikiPage } from '../types/wiki';
import { computeSearchSnippet, formatRelativeDate } from '../lib/wikiUtils';

interface SearchModalProps {
  open: boolean;
  pages: WikiPage[];
  onClose: () => void;
  onSelectPage: (pageId: string, query?: string) => void;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded-sm bg-[#0969da]/14 px-0.5 font-medium text-[#0969da] dark:bg-[#58a6ff]/20 dark:text-[#79c0ff]"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

export function SearchModal({ open, pages, onClose, onSelectPage }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [...pages]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .map((page) => ({
          page,
          snippet: computeSearchSnippet(page.content, ''),
          score: 1,
        }));
    }

    return pages
      .map((page) => {
        const titleHit = page.title.toLowerCase().includes(q);
        const pathHit = page.path.toLowerCase().includes(q);
        const folderHit = page.folder.toLowerCase().includes(q);
        const contentHit = page.content.toLowerCase().includes(q);
        const score =
          (page.title.toLowerCase().startsWith(q) ? 8 : 0) +
          (titleHit ? 5 : 0) +
          (folderHit ? 2 : 0) +
          (pathHit ? 2 : 0) +
          (contentHit ? 1 : 0);
        return {
          page,
          score,
          snippet: computeSearchSnippet(page.content, query),
        };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.page.title.localeCompare(b.page.title));
  }, [pages, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length === 0 ? 0 : (prev + 1) % results.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0 ? 0 : (prev - 1 + results.length) % results.length,
        );
      } else if (e.key === 'Enter' && results.length > 0) {
        e.preventDefault();
        onSelectPage(results[activeIndex].page.id, query.trim());
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, query, onClose, onSelectPage]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0c1016]/50 px-3 pt-[4vh] backdrop-blur-[2px] sm:px-4 sm:pt-[10vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search wiki pages"
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-[#d4dce7] bg-white shadow-2xl dark:border-[#2a3444] dark:bg-[#121821]"
      >
        <div className="flex items-center gap-3 border-b border-[#e5eaf1] px-4 py-3.5 dark:border-[#212a36]">
          <Search className="h-4.5 w-4.5 shrink-0 text-[#687587] dark:text-[#7f8ea3]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search wiki pages, headings, or paths…"
            className="w-full bg-transparent text-[16px] text-[#11161c] placeholder:text-[#7d8898] focus:outline-none sm:text-[15px] dark:text-[#f0f5fb] dark:placeholder:text-[#657386]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="rounded p-1 text-[#687587] hover:bg-[#eef2f7] hover:text-[#11161c] dark:text-[#7f8ea3] dark:hover:bg-[#1e2734] dark:hover:text-[#f0f5fb]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[#dce2ec] px-1.5 py-0.5 font-mono text-[11px] text-[#647082] hover:bg-[#f3f5f8] dark:border-[#2a3444] dark:text-[#8694a8] dark:hover:bg-[#1e2734]"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-2 sm:max-h-[420px]">
          {results.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm font-medium text-[#171c23] dark:text-[#e6edf6]">
                No matching pages
              </p>
              <p className="mt-1 text-xs text-[#687587] dark:text-[#8290a3]">
                Try another keyword or clear your search filter.
              </p>
            </div>
          ) : (
            <>
              <p className="px-3 pb-1.5 pt-2 text-[11.5px] font-medium text-[#687587] dark:text-[#7e8ca0]">
                {query.trim()
                  ? `${results.length} matching page${results.length === 1 ? '' : 's'}`
                  : 'All pages'}
              </p>

              {results.map((entry, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={entry.page.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onSelectPage(entry.page.id, query.trim());
                      onClose();
                    }}
                    className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'bg-[#eff4fb] dark:bg-[#1b2636]'
                        : 'hover:bg-[#f5f7fa] dark:hover:bg-[#171f2b]'
                    }`}
                  >
                    <FileText
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isActive
                          ? 'text-[#0969da] dark:text-[#58a6ff]'
                          : 'text-[#738092] dark:text-[#738297]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#11161c] dark:text-[#edf2f8]">
                          <HighlightMatch text={entry.page.title} query={query} />
                        </span>
                        <span className="shrink-0 text-[11px] tabular-nums text-[#6d798b] dark:text-[#7e8ca0]">
                          {formatRelativeDate(entry.page.updatedAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-[#6d798b] dark:text-[#7c8a9e]">
                        {entry.page.path}
                      </p>
                      {entry.snippet && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4d596a] dark:text-[#98a6b8]">
                          <HighlightMatch text={entry.snippet} query={query} />
                        </p>
                      )}
                    </div>
                    {isActive && (
                      <CornerDownLeft className="mt-1 h-3.5 w-3.5 shrink-0 text-[#0969da] dark:text-[#58a6ff]" />
                    )}
                  </button>
                );
              })}
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#e5eaf1] bg-[#f7f9fc] px-4 py-2 text-[11px] text-[#687587] dark:border-[#212a36] dark:bg-[#0f141c] dark:text-[#7e8ca0]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>Enter Open</span>
            <span>Esc Close</span>
          </div>
          <span className="tabular-nums">{pages.length} indexed</span>
        </div>
      </div>
    </div>
  );
}
