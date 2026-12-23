import React, { useEffect, useMemo, useState } from 'react';
import type { TocHeading } from '../types/wiki';

interface TableOfContentsProps {
  headings: TocHeading[];
}

export function TableOfContents({ headings }: TableOfContentsProps) {
  const displayHeadings = useMemo(
    () => (headings.length > 24 ? headings.filter((h) => h.level <= 2) : headings),
    [headings],
  );
  const [activeId, setActiveId] = useState<string>(displayHeadings[0]?.id ?? '');

  useEffect(() => {
    if (!displayHeadings.length) return;
    setActiveId(displayHeadings[0].id);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-80px 0px -65% 0px', threshold: 0.1 },
    );

    const elements = displayHeadings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => Boolean(el));
    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [displayHeadings]);

  if (displayHeadings.length < 2) return null;

  return (
    <aside className="hidden xl:block">
      <div className="sticky top-[7.5rem] max-h-[calc(100vh-9rem)] overflow-y-auto pl-2">
        <p className="mb-3 text-xs font-semibold text-[#3b4554] dark:text-[#b4c1d1]">
          On this page
        </p>
        <nav aria-label="Table of contents" className="space-y-1 border-l border-[#e5eaf1] dark:border-[#1f2835]">
          {displayHeadings.map((h) => {
            const isActive = activeId === h.id;
            const indentClass =
              h.level === 1
                ? 'pl-3'
                : h.level === 2
                  ? 'pl-3'
                  : h.level === 3
                    ? 'pl-6'
                    : 'pl-8';
            return (
              <a
                key={h.id}
                href={`#${h.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  const target = document.getElementById(h.id);
                  if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    setActiveId(h.id);
                  }
                }}
                className={`-ml-px block border-l py-1 text-[12.5px] leading-snug transition-colors ${indentClass} ${
                  isActive
                    ? 'border-[#0969da] font-medium text-[#0969da] dark:border-[#58a6ff] dark:text-[#58a6ff]'
                    : 'border-transparent text-[#647082] hover:text-[#171c23] dark:text-[#8290a3] dark:hover:text-[#dce5f0]'
                }`}
              >
                {h.text}
              </a>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
