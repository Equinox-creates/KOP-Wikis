import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy, ExternalLink, Hash } from 'lucide-react';
import type { WikiPage } from '../types/wiki';
import {
  extractFrontmatterStripped,
  findPageByWikiTarget,
  preprocessWikiLinks,
  sanitizeHref,
  slugify,
} from '../lib/wikiUtils';

interface MarkdownRendererProps {
  content: string;
  pages: WikiPage[];
  onSelectPage: (pageId: string) => void;
}

function getNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return getNodeText(node.props.children);
  }
  return '';
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const langMatch = /language-([a-z0-9_+-]+)/i.exec(className || '');
  const language = langMatch ? langMatch[1] : '';
  const codeText = getNodeText(children).replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="group my-5 overflow-hidden rounded-lg border border-[#e1e6ee] bg-[#f6f8fb] dark:border-[#242e3c] dark:bg-[#111720]">
      <div className="flex items-center justify-between border-b border-[#e5eaf1] bg-[#eef2f7]/80 px-3.5 py-1.5 text-xs text-[#596575] dark:border-[#1e2733] dark:bg-[#161d27] dark:text-[#8b99ab]">
        <span className="font-mono text-[11px] font-medium">
          {language || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium text-[#4a5565] transition-colors hover:bg-[#e1e7f0] hover:text-[#171c23] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0969da] dark:text-[#98a6b8] dark:hover:bg-[#222c3a] dark:hover:text-[#e6edf6] dark:focus-visible:outline-[#58a6ff]"
        >
          {copied ? (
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
      <pre className="overflow-x-auto p-4 text-[13px] leading-6 text-[#1e2631] dark:text-[#d8e1ec]">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content, pages, onSelectPage }: MarkdownRendererProps) {
  const processed = useMemo(() => {
    const body = extractFrontmatterStripped(content);
    return preprocessWikiLinks(body);
  }, [content]);

  const headingCounts = new Map<string, number>();
  const nextHeadingId = (text: string): string => {
    const base = slugify(text);
    const count = headingCounts.get(base) ?? 0;
    headingCounts.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  const makeHeading =
    (Tag: 'h1' | 'h2' | 'h3' | 'h4') =>
    ({ children }: { children?: React.ReactNode }) => {
      const text = getNodeText(children);
      const id = nextHeadingId(text);
      return (
        <Tag id={id} className="group relative">
          {children}
          <a
            href={`#${id}`}
            aria-label={`Link to section ${text}`}
            className="ml-2 inline-flex align-middle opacity-0 transition-opacity group-hover:opacity-70 hover:!opacity-100 !no-underline"
          >
            <Hash className="h-4 w-4 text-[#6d7989] dark:text-[#7c8a9e]" />
          </a>
        </Tag>
      );
    };

  return (
    <div className="folio-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        urlTransform={(url) => {
          if (url.startsWith('#wiki:')) return url;
          return sanitizeHref(url);
        }}
        components={{
          h1: makeHeading('h1'),
          h2: makeHeading('h2'),
          h3: makeHeading('h3'),
          h4: makeHeading('h4'),
          pre: ({ children }) => {
            if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(children)) {
              return (
                <CodeBlock className={children.props.className}>
                  {children.props.children}
                </CodeBlock>
              );
            }
            return <pre>{children}</pre>;
          },
          a: ({ href = '', children }) => {
            if (href.startsWith('#wiki:')) {
              const target = decodeURIComponent(href.slice(6));
              const existing = findPageByWikiTarget(pages, target);
              if (existing) {
                return (
                  <button
                    type="button"
                    onClick={() => onSelectPage(existing.id)}
                    className="inline cursor-pointer font-medium text-[#0969da] underline decoration-[#0969da]/35 underline-offset-[3px] transition-colors hover:decoration-[#0969da] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0969da] dark:text-[#58a6ff] dark:decoration-[#58a6ff]/40 dark:hover:decoration-[#58a6ff]"
                  >
                    {children}
                  </button>
                );
              }
              return <span className="font-medium text-[#525e6f] dark:text-[#98a6b8]">{children}</span>;
            }

            // Resolve relative Markdown file links inside the wiki cleanly
            if (/^\.?\.?\/.*\.md$/i.test(href) || /^[^:/]+\.md$/i.test(href)) {
              const cleanTarget = href
                .replace(/^(\.\.?\/)+/, '')
                .replace(/\.md$/i, '')
                .split('/')
                .pop() || href;
              const existing = findPageByWikiTarget(pages, cleanTarget);
              if (existing) {
                return (
                  <button
                    type="button"
                    onClick={() => onSelectPage(existing.id)}
                    className="inline cursor-pointer font-medium text-[#0969da] underline decoration-[#0969da]/35 underline-offset-[3px] transition-colors hover:decoration-[#0969da] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0969da] dark:text-[#58a6ff] dark:decoration-[#58a6ff]/40 dark:hover:decoration-[#58a6ff]"
                  >
                    {children}
                  </button>
                );
              }
            }

            const isExternal = /^https?:\/\//i.test(href);
            return (
              <a
                href={href}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
                className="break-words"
              >
                {children}
                {isExternal && (
                  <ExternalLink className="ml-1 inline h-3 w-3 shrink-0 -translate-y-[1px] opacity-65" />
                )}
              </a>
            );
          },
          table: ({ children }) => (
            <div className="my-5 max-w-full overflow-x-auto [-webkit-overflow-scrolling:touch]">
              <table className="!my-0 min-w-[440px] sm:min-w-0">{children}</table>
            </div>
          ),
        }}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
}
