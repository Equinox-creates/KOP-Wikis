# Folio — Markdown Wiki

A refined, GitHub-inspired Markdown wiki reader with light and dark modes, instant `⌘K` / `/` search, collapsible sidebar navigation, automatic Table of Contents, revision diffs, and native `docs/` Markdown loading.

## Project Structure

```text
.
├── docs/                  # Markdown wiki pages (automatically shown in the sidebar)
│   ├── _config.yml
│   ├── index.md
│   ├── getting-started.md
│   ├── writing-markdown.md
│   ├── editorial-style-guide.md
│   ├── changelog.md
│   └── deployment/
│       └── github-pages.md
├── public/
│   └── .nojekyll          # Ensures Vite assets are served cleanly on GitHub Pages
├── server.ts              # Express + Vite server (with zero-WebSocket dev shim)
├── src/
│   ├── components/        # Markdown renderer, Search modal, History, Publishing, TOC
│   ├── lib/               # Wiki utilities and /docs Markdown loader
│   ├── types/             # TypeScript interfaces
│   ├── App.tsx
│   ├── index.css          # Tailwind v4 dual-theme styles & prose typography
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts         # Uses relative base path for GitHub Pages compatibility
```

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run start
```

## Adding or Editing Wiki Pages

Place or edit any `.md` file inside `docs/` and push to GitHub. Subfolders inside `docs/` are automatically grouped into collapsible sections in the sidebar.
