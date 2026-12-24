import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE_PATH || './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Mirror the compiled static app into docs/ so GitHub Pages deployed
      // from branch (/docs) serves the full interactive UI without needing
      // Jekyll or .github/workflows permissions.
      {
        name: 'sync-dist-to-github-pages-docs',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const docsDir = path.resolve(__dirname, 'docs');
          if (!fs.existsSync(distDir)) {
            return;
          }
          fs.rmSync(docsDir, {recursive: true, force: true});
          fs.cpSync(distDir, docsDir, {recursive: true, force: true});

          const indexHtmlPath = path.resolve(docsDir, 'index.html');
          if (fs.existsSync(indexHtmlPath)) {
            const baseHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
            const canonicalBase = 'https://equinox-creates.github.io/KOP-Wikis/';
            const routes: Array<{slug: string; title: string; description: string}> = [
              {
                slug: 'home',
                title: 'Home — KOP Wiki & Support',
                description: 'Kingdom of Powers (KOP) — An Independent Animation Team and Creative Community.',
              },
              {
                slug: 'history',
                title: 'History — KOP Wiki & Support',
                description: 'History of KOP – Kingdom of Powers, founded on 16 October 2025 by Reno.',
              },
              {
                slug: 'credit',
                title: 'Credit — KOP Wiki & Support',
                description: 'Acknowledgments for the team, founder, and developers behind KOP – Kingdom of Powers.',
              },
              {
                slug: 'bot',
                title: 'Bot — KOP Wiki & Support',
                description: 'Overview of the KingDom of Powers Discord bot: verification, tickets, recruitment, and moderation tools.',
              },
              {
                slug: 'command-catalog',
                title: 'Command Catalog — KOP Wiki & Support',
                description: 'Official commands, mention triggers, and interactive buttons for the KingDom of Powers Discord bot.',
              },
              {
                slug: 'bot-faq',
                title: 'Bot FAQ — KOP Wiki & Support',
                description: 'Frequently asked questions about the KOP Discord bot and support center.',
              },
              {
                slug: 'service-and-policy',
                title: 'Service and Policy — KOP Wiki & Support',
                description: 'Terms of service, acceptable use, and privacy guidelines for the KOP bot and wiki.',
              },
              {
                slug: 'faq',
                title: 'FAQ — KOP Wiki & Support',
                description: 'Official Frequently Asked Questions for KOP – Kingdom of Powers.',
              },
              {
                slug: 'feedback',
                title: 'Feedback & Support — KOP Wiki & Support',
                description: 'Submit feedback, error reports, suggestions, or other messages to the KOP support center.',
              },
            ];

            for (const route of routes) {
              const routeDir = path.resolve(docsDir, route.slug);
              fs.mkdirSync(routeDir, {recursive: true});
              const routeUrl = `${canonicalBase}${route.slug}`;
              const escapedTitle = route.title.replace(/&/g, '&amp;');
              const escapedDesc = route.description.replace(/"/g, '&quot;');
              const routeHtml = baseHtml
                .replace(/(src|href)="\.\/assets\//g, '$1="../assets/')
                .replace(/<title>[^<]*<\/title>/, `<title>${escapedTitle}</title>`)
                .replace(
                  /<meta name="description" content="[^"]*"\s*\/?>/,
                  `<meta name="description" content="${escapedDesc}" />`,
                )
                .replace(
                  /<meta property="og:title" content="[^"]*"\s*\/?>/,
                  `<meta property="og:title" content="${escapedTitle}" />`,
                )
                .replace(
                  /<meta property="og:description" content="[^"]*"\s*\/?>/,
                  `<meta property="og:description" content="${escapedDesc}" />`,
                )
                .replace(
                  /<meta property="og:url" content="[^"]*"\s*\/?>/,
                  `<meta property="og:url" content="${routeUrl}" />`,
                )
                .replace(
                  /<link rel="canonical" href="[^"]*"\s*\/?>/,
                  `<link rel="canonical" href="${routeUrl}" />`,
                )
                .replace(
                  /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
                  `<meta name="twitter:title" content="${escapedTitle}" />`,
                )
                .replace(
                  /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
                  `<meta name="twitter:description" content="${escapedDesc}" />`,
                );
              fs.writeFileSync(path.resolve(routeDir, 'index.html'), routeHtml);
            }

            // Smart 404 fallback for unknown subpaths on GitHub Pages
            const fallbackHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>KOP — Wiki &amp; Support</title>
    <script>
      (function () {
        var isGhProject = /^\\/KOP-Wikis(\\/|$)/i.test(window.location.pathname);
        var base = isGhProject ? '/KOP-Wikis/' : '/';
        window.location.replace(base);
      })();
    </script>
  </head>
  <body></body>
</html>
`;
            fs.writeFileSync(path.resolve(docsDir, '404.html'), fallbackHtml);
          }

          fs.writeFileSync(path.resolve(docsDir, '.nojekyll'), '');
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
