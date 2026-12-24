import type { WikiPage, WikiRevision } from '../types/wiki';
import { folderFromPath, slugify, titleFromPath } from './wikiUtils';

const daysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

interface PageMeta {
  title: string;
  folder: string;
  author: string;
  updatedAt: string;
  order: number;
  revisions: WikiRevision[];
}

const DOC_META: Record<string, PageMeta> = {
  'content/index.md': {
    title: 'Home',
    folder: '',
    author: 'KOP Team',
    updatedAt: daysAgo(0),
    order: 1,
    revisions: [
      {
        id: 'rev-home-2',
        message: 'Publish official Kingdom of Powers overview and founding details',
        author: 'KOP Team',
        timestamp: daysAgo(0),
        content: '',
      },
      {
        id: 'rev-home-1',
        message: 'Initial KOP – Kingdom of Powers summary',
        author: 'Reno',
        timestamp: '2025-10-16T12:00:00.000Z',
        content: `# KOP – Kingdom of Powers

*An Independent Animation Team and Creative Community*

**Kingdom of Powers (KOP)** was founded on **16 October 2025** by **Reno**.

- **Official YouTube Channel:** https://www.youtube.com/@KoPOfficialYT
- **Official Discord Server:** https://discord.gg/vp3EkW68Se
`,
      },
    ],
  },
  'content/history.md': {
    title: 'History',
    folder: '',
    author: 'KOP Team',
    updatedAt: daysAgo(0),
    order: 2,
    revisions: [
      {
        id: 'rev-hist-1',
        message: 'Publish official History of KOP – Kingdom of Powers',
        author: 'KOP Team',
        timestamp: daysAgo(0),
        content: '',
      },
    ],
  },
  'content/credit.md': {
    title: 'Credit',
    folder: '',
    author: 'KOP Team',
    updatedAt: daysAgo(0),
    order: 3,
    revisions: [
      {
        id: 'rev-credit-1',
        message: 'Add KOP – Kingdom of Powers credits page',
        author: 'KOP Team',
        timestamp: daysAgo(0),
        content: '',
      },
    ],
  },
  'content/bot.md': {
    title: 'Bot',
    folder: 'Bot',
    author: 'KOP Team',
    updatedAt: daysAgo(0),
    order: 4,
    revisions: [
      {
        id: 'rev-bot-1',
        message: 'Add official KOP Bot overview wiki page',
        author: 'KOP Team',
        timestamp: daysAgo(0),
        content: '',
      },
    ],
  },
  'content/command-catalog.md': {
    title: 'Command Catalog',
    folder: 'Bot',
    author: 'KOP Team',
    updatedAt: daysAgo(0),
    order: 5,
    revisions: [
      {
        id: 'rev-cmd-catalog-2',
        message: 'Update Command Catalog with official KingDom of Powers bot triggers table',
        author: 'KOP Team',
        timestamp: daysAgo(0),
        content: '',
      },
    ],
  },
  'content/bot-faq.md': {
    title: 'Bot FAQ',
    folder: 'Bot',
    author: 'KOP Team',
    updatedAt: daysAgo(0),
    order: 6,
    revisions: [
      {
        id: 'rev-bot-faq-1',
        message: 'Add Bot FAQ page',
        author: 'KOP Team',
        timestamp: daysAgo(0),
        content: '',
      },
    ],
  },
  'content/service-and-policy.md': {
    title: 'Service and Policy',
    folder: 'Bot',
    author: 'KOP Team',
    updatedAt: daysAgo(0),
    order: 7,
    revisions: [
      {
        id: 'rev-service-policy-1',
        message: 'Add Bot Service and Policy page',
        author: 'KOP Team',
        timestamp: daysAgo(0),
        content: '',
      },
    ],
  },
  'content/faq.md': {
    title: 'FAQ',
    folder: 'Support',
    author: 'KOP Team',
    updatedAt: daysAgo(0),
    order: 8,
    revisions: [
      {
        id: 'rev-faq-2',
        message: 'Publish official KOP – Kingdom of Powers FAQ (Q1–Q88)',
        author: 'KOP Team',
        timestamp: daysAgo(0),
        content: '',
      },
      {
        id: 'rev-faq-1',
        message: 'Add initial troubleshooting FAQ',
        author: 'KOP Team',
        timestamp: daysAgo(2),
        content: `# Troubleshooting & FAQ

Quick solutions for the most common questions about running KOP in your Discord server.
`,
      },
    ],
  },
};

const rawDocFiles = import.meta.glob<string>('/content/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const WIKI_PAGES: WikiPage[] = Object.entries(rawDocFiles)
  .map(([globPath, rawContent]) => {
    const path = globPath.replace(/^\/+/, '');
    const meta = DOC_META[path];
    const title = meta?.title ?? titleFromPath(path);
    const folder = meta?.folder ?? folderFromPath(path, 'content');
    const updatedAt = meta?.updatedAt ?? daysAgo(1);
    const author = meta?.author ?? 'KOP Team';
    const baseRevs = meta?.revisions ?? [];
    const revisions: WikiRevision[] =
      baseRevs.length > 0
        ? [{ ...baseRevs[0], content: rawContent }, ...baseRevs.slice(1)]
        : [
            {
              id: `rev-${slugify(path)}`,
              message: `Latest version of ${title}`,
              author,
              timestamp: updatedAt,
              content: rawContent,
            },
          ];

    return {
      id: slugify(path),
      slug: slugify(title),
      path,
      title,
      folder,
      content: rawContent,
      updatedAt,
      author,
      revisions,
    };
  })
  .sort((a, b) => {
    const orderA = DOC_META[a.path]?.order ?? 99;
    const orderB = DOC_META[b.path]?.order ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return a.path.localeCompare(b.path);
  });
