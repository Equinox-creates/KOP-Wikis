import React, { useState } from 'react';
import { Check, Copy, FileText, FolderOpen, Globe } from 'lucide-react';

const JEKYLL_CONFIG = `title: Folio Wiki
description: Documentation and engineering notes for this repository
markdown: kramdown
highlighter: rouge
permalink: pretty
exclude:
  - node_modules
  - package.json
`;

const FOLDER_TREE = `docs/
├── _config.yml
├── index.md
├── getting-started.md
├── writing-markdown.md
├── editorial-style-guide.md
├── changelog.md
└── deployment/
    └── github-pages.md
`;

export function DeploymentsView() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="max-w-4xl space-y-8">
      <div className="border-b border-[#e1e6ee] pb-4 dark:border-[#212a36]">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#11161c] dark:text-[#f0f5fb]">
          Publishing with GitHub Pages
        </h1>
        <p className="mt-1 text-sm text-[#5a6575] dark:text-[#92a0b3]">
          All wiki pages live as plain Markdown files inside <code className="font-mono text-xs">docs/</code> and automatically populate the sidebar on every push.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: <FolderOpen className="h-4.5 w-4.5 text-[#0969da] dark:text-[#58a6ff]" />,
            title: '01. Keep docs in /docs',
            body: 'Store .md files in docs/ or subfolders. Nested folders appear automatically as collapsible sidebar sections.',
          },
          {
            icon: <FileText className="h-4.5 w-4.5 text-[#0969da] dark:text-[#58a6ff]" />,
            title: '02. Push cleanly',
            body: 'No extra workflow files or OAuth tokens are needed—standard repository pushes sync directly with GitHub.',
          },
          {
            icon: <Globe className="h-4.5 w-4.5 text-[#1a7f37] dark:text-[#3fb950]" />,
            title: '03. Enable Pages',
            body: 'In GitHub Settings → Pages, choose Deploy from a branch, select main, and set the folder to /docs.',
          },
        ].map((step) => (
          <div
            key={step.title}
            className="rounded-xl border border-[#e1e6ee] bg-white p-5 dark:border-[#242e3c] dark:bg-[#111720]"
          >
            <div className="mb-3">{step.icon}</div>
            <h2 className="font-display text-sm font-semibold text-[#11161c] dark:text-[#f0f5fb]">
              {step.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5a6575] dark:text-[#92a0b3]">
              {step.body}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-[#e1e6ee] bg-white dark:border-[#242e3c] dark:bg-[#111720]">
          <div className="flex items-center justify-between border-b border-[#e5eaf1] bg-[#f6f8fb] px-4 py-2.5 dark:border-[#1e2733] dark:bg-[#151c26]">
            <span className="font-mono text-xs font-medium text-[#3b4554] dark:text-[#c7d2e0]">
              docs/ layout
            </span>
            <button
              type="button"
              onClick={() => void copyText('tree', FOLDER_TREE)}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-[#525e6f] hover:bg-[#e5eaf1] hover:text-[#11161c] dark:text-[#98a6b8] dark:hover:bg-[#222c3a] dark:hover:text-[#f0f5fb]"
            >
              {copiedId === 'tree' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#1a7f37] dark:text-[#3fb950]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-6 text-[#27313f] dark:text-[#cfd8e4]">
            {FOLDER_TREE}
          </pre>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#e1e6ee] bg-white dark:border-[#242e3c] dark:bg-[#111720]">
          <div className="flex items-center justify-between border-b border-[#e5eaf1] bg-[#f6f8fb] px-4 py-2.5 dark:border-[#1e2733] dark:bg-[#151c26]">
            <span className="font-mono text-xs font-medium text-[#3b4554] dark:text-[#c7d2e0]">
              docs/_config.yml
            </span>
            <button
              type="button"
              onClick={() => void copyText('jekyll', JEKYLL_CONFIG)}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-[#525e6f] hover:bg-[#e5eaf1] hover:text-[#11161c] dark:text-[#98a6b8] dark:hover:bg-[#222c3a] dark:hover:text-[#f0f5fb]"
            >
              {copiedId === 'jekyll' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#1a7f37] dark:text-[#3fb950]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-6 text-[#27313f] dark:text-[#cfd8e4]">
            {JEKYLL_CONFIG}
          </pre>
        </div>
      </div>
    </div>
  );
}
