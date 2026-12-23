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
  'docs/index.md': {
    title: 'Home',
    folder: '',
    author: 'Maya Lin',
    updatedAt: daysAgo(1),
    order: 1,
    revisions: [
      {
        id: 'rev-home-2',
        message: 'Refine overview and quick navigation links',
        author: 'Maya Lin',
        timestamp: daysAgo(1),
        content: `# Welcome to Folio

Folio is a quiet, fast Markdown wiki built for teams who keep their documentation close to their code. Pages live as plain \`.md\` files inside \`docs/\`, render with crisp typography and syntax highlighting, and work cleanly with **GitHub Pages**.

## Start here

- [[Getting Started]] — Understand how \`docs/\` maps straight into the wiki sidebar.
- [[Writing Markdown]] — Reference for headings, tables, task lists, code blocks, and \`[[Wiki Links]]\`.
- [[GitHub Pages Deployment]] — Publish the \`docs/\` folder using branch-based GitHub Pages.
- [[Editorial Style Guide]] — Conventions for naming files and keeping documentation readable.
- [[Changelog]] — Notable updates to this repository documentation.
`,
      },
      {
        id: 'rev-home-1',
        message: 'Initial wiki home page',
        author: 'David Park',
        timestamp: daysAgo(6),
        content: `# Welcome to Folio

Folio is a Markdown wiki for teams who keep documentation close to their code.

## Start here

- [[Getting Started]]
- [[Writing Markdown]]
- [[GitHub Pages Deployment]]
`,
      },
    ],
  },
  'docs/getting-started.md': {
    title: 'Getting Started',
    folder: 'Guides',
    author: 'David Park',
    updatedAt: daysAgo(2),
    order: 2,
    revisions: [
      {
        id: 'rev-gs-2',
        message: 'Document docs/ folder convention and GitHub Pages support',
        author: 'David Park',
        timestamp: daysAgo(2),
        content: `# Getting Started

All wiki pages are loaded directly from plain Markdown files stored in your repository's \`docs/\` folder.

| Folder | Purpose |
| :--- | :--- |
| \`docs/index.md\` | Wiki landing page |
| \`docs/*.md\` | Top-level documentation pages |
| \`docs/<section>/*.md\` | Automatically grouped into collapsible sidebar sections |
`,
      },
      {
        id: 'rev-gs-1',
        message: 'Add initial getting started notes',
        author: 'David Park',
        timestamp: daysAgo(5),
        content: `# Getting Started

Wiki pages live as plain Markdown files inside \`docs/\`.
`,
      },
    ],
  },
  'docs/writing-markdown.md': {
    title: 'Writing Markdown',
    folder: 'Guides',
    author: 'Elena Torres',
    updatedAt: daysAgo(3),
    order: 3,
    revisions: [
      {
        id: 'rev-md-2',
        message: 'Add GFM tables, code block, and wiki link examples',
        author: 'Elena Torres',
        timestamp: daysAgo(3),
        content: `# Writing Markdown

Folio renders GitHub-Flavored Markdown (GFM) with syntax highlighting, balanced typography, automatic anchor links, and internal wiki linking.
`,
      },
    ],
  },
  'docs/deployment/github-pages.md': {
    title: 'GitHub Pages Deployment',
    folder: 'Deployment',
    author: 'Maya Lin',
    updatedAt: daysAgo(1),
    order: 4,
    revisions: [
      {
        id: 'rev-pages-2',
        message: 'Switch instructions to branch-based /docs publishing',
        author: 'Maya Lin',
        timestamp: daysAgo(1),
        content: `# GitHub Pages Deployment

Publish cleanly from the \`main\` branch and \`/docs\` folder in GitHub Settings → Pages without extra workflow files.
`,
      },
    ],
  },
  'docs/editorial-style-guide.md': {
    title: 'Editorial Style Guide',
    folder: 'Reference',
    author: 'Samir Patel',
    updatedAt: daysAgo(7),
    order: 5,
    revisions: [
      {
        id: 'rev-style-1',
        message: 'Publish initial editorial guidelines',
        author: 'Samir Patel',
        timestamp: daysAgo(7),
        content: `# Editorial Style Guide

Consistent writing makes a wiki feel authored by one thoughtful team.
`,
      },
    ],
  },
  'docs/changelog.md': {
    title: 'Changelog',
    folder: 'Reference',
    author: 'David Park',
    updatedAt: daysAgo(1),
    order: 6,
    revisions: [
      {
        id: 'rev-log-1',
        message: 'Update changelog for streamlined GitHub-ready structure',
        author: 'David Park',
        timestamp: daysAgo(1),
        content: `# Changelog

Notable updates to this documentation workspace.
`,
      },
    ],
  },
};

// Automatically discover and bundle every Markdown file placed inside /docs
const rawDocFiles = import.meta.glob<string>('/docs/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const WIKI_PAGES: WikiPage[] = Object.entries(rawDocFiles)
  .map(([globPath, rawContent]) => {
    const path = globPath.replace(/^\/+/, '');
    const meta = DOC_META[path];
    const title = meta?.title ?? titleFromPath(path);
    const folder = meta?.folder ?? folderFromPath(path, 'docs');
    const updatedAt = meta?.updatedAt ?? daysAgo(1);
    const author = meta?.author ?? 'Repository contributor';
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
