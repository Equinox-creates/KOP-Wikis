import React, { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import type { WikiPage } from '../types/wiki';
import { computeLineDiff, formatRelativeDate } from '../lib/wikiUtils';

interface HistoryViewProps {
  page: WikiPage | null;
}

export function HistoryView({ page }: HistoryViewProps) {
  const revisions = page?.revisions ?? [];
  const [selectedRevId, setSelectedRevId] = useState<string | null>(revisions[0]?.id ?? null);

  const selectedIndex = useMemo(() => {
    if (!revisions.length) return -1;
    const idx = revisions.findIndex((r) => r.id === selectedRevId);
    return idx >= 0 ? idx : 0;
  }, [revisions, selectedRevId]);

  const diffLines = useMemo(() => {
    if (selectedIndex < 0 || !revisions[selectedIndex]) return [];
    const current = revisions[selectedIndex].content;
    const previous = revisions[selectedIndex + 1]?.content ?? '';
    return computeLineDiff(previous, current);
  }, [revisions, selectedIndex]);

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const line of diffLines) {
      if (line.type === 'add') added++;
      if (line.type === 'remove') removed++;
    }
    return { added, removed };
  }, [diffLines]);

  if (!page) {
    return (
      <div className="py-16 text-center text-sm text-[#687587] dark:text-[#8694a8]">
        Select a wiki page from the sidebar to inspect its revision history.
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div className="border-b border-[#e1e6ee] pb-4 dark:border-[#212a36]">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#11161c] dark:text-[#f0f5fb]">
          Revision history
        </h1>
        <p className="mt-1 text-sm text-[#5a6575] dark:text-[#92a0b3]">
          {page.title} <span aria-hidden="true">·</span>{' '}
          <span className="font-mono text-xs">{page.path}</span>
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-xl border border-[#e1e6ee] bg-white dark:border-[#242e3c] dark:bg-[#111720]">
          <div className="flex items-center justify-between border-b border-[#e5eaf1] bg-[#f6f8fb] px-4 py-2.5 text-xs font-medium text-[#525e6f] dark:border-[#1e2733] dark:bg-[#151c26] dark:text-[#94a2b5]">
            <span className="inline-flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" />
              Revisions
            </span>
            <span className="tabular-nums">{revisions.length}</span>
          </div>
          {revisions.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-[#687587] dark:text-[#8694a8]">
              Tracked directly via Git commits in your repository.
            </p>
          ) : (
            <ul className="divide-y divide-[#eaeef4] dark:divide-[#1d2531]">
              {revisions.map((rev, idx) => {
                const isActive = idx === selectedIndex;
                return (
                  <li key={rev.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedRevId(rev.id)}
                      className={`w-full px-4 py-3 text-left transition-colors ${
                        isActive
                          ? 'bg-[#eff4fb] dark:bg-[#1a2535]'
                          : 'hover:bg-[#f7f9fc] dark:hover:bg-[#161e29]'
                      }`}
                    >
                      <p className="text-sm font-medium text-[#171c23] dark:text-[#e6edf6]">
                        {rev.message}
                      </p>
                      <p className="mt-1 text-xs tabular-nums text-[#677385] dark:text-[#8290a3]">
                        {rev.author} <span aria-hidden="true">·</span>{' '}
                        {formatRelativeDate(rev.timestamp)}
                        {idx === 0 ? ' · Latest' : ''}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-[#e1e6ee] bg-white dark:border-[#242e3c] dark:bg-[#111720]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5eaf1] bg-[#f6f8fb] px-4 py-2.5 text-xs dark:border-[#1e2733] dark:bg-[#151c26]">
            <span className="font-medium text-[#171c23] dark:text-[#e6edf6]">
              {revisions[selectedIndex]?.message || page.path}
            </span>
            {revisions.length > 0 && (
              <div className="flex items-center gap-2.5 font-mono tabular-nums">
                <span className="text-[#1a7f37] dark:text-[#3fb950]">+{stats.added}</span>
                <span className="text-[#cf222e] dark:text-[#f85149]">-{stats.removed}</span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto font-mono text-[12.5px] leading-6">
            {diffLines.length === 0 ? (
              <p className="px-5 py-10 text-center font-sans text-sm text-[#687587] dark:text-[#8694a8]">
                No line-by-line diff recorded for this file.
              </p>
            ) : (
              diffLines.map((line, i) => (
                <div
                  key={i}
                  className={`flex min-w-max ${
                    line.type === 'add'
                      ? 'bg-[#e6ffec] text-[#116329] dark:bg-[#14301f] dark:text-[#7ee787]'
                      : line.type === 'remove'
                        ? 'bg-[#ffebe9] text-[#82071e] dark:bg-[#331619] dark:text-[#ffa198]'
                        : 'text-[#394352] dark:text-[#b4c0d0]'
                  }`}
                >
                  <span className="w-10 shrink-0 select-none px-2 text-right tabular-nums text-[#7b8798] dark:text-[#5d6b7e]">
                    {line.oldNum ?? ''}
                  </span>
                  <span className="w-10 shrink-0 select-none px-2 text-right tabular-nums text-[#7b8798] dark:text-[#5d6b7e]">
                    {line.newNum ?? ''}
                  </span>
                  <span className="w-5 shrink-0 select-none text-center opacity-75">
                    {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                  </span>
                  <span className="whitespace-pre pr-6">{line.text || ' '}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
