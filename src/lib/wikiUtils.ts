import type { DiffLine, TocHeading, WikiPage } from '../types/wiki';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/\.mdx?|\.markdown$/i, '')
    .replace(/[^a-z0-9\s/_-]+/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'untitled';
}

export function titleFromPath(filePath: string): string {
  const base = filePath.split('/').pop() || filePath;
  const withoutExt = base.replace(/\.(md|mdx|markdown)$/i, '');
  if (withoutExt.toLowerCase() === 'index' || withoutExt.toLowerCase() === 'readme') {
    const parts = filePath.split('/');
    if (parts.length > 1) {
      return humanizeSegment(parts[parts.length - 2]);
    }
    return 'Home';
  }
  return humanizeSegment(withoutExt);
}

export function folderFromPath(filePath: string, rootDir: string): string {
  const stripped = rootDir && filePath.startsWith(`${rootDir}/`)
    ? filePath.slice(rootDir.length + 1)
    : filePath;
  const parts = stripped.split('/');
  if (parts.length <= 1) return '';
  return parts.slice(0, -1).map(humanizeSegment).join(' / ');
}

function humanizeSegment(segment: string): string {
  return segment
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export function extractHeadings(markdown: string): TocHeading[] {
  const lines = markdown.split('\n');
  const headings: TocHeading[] = [];
  let inFence = false;
  const seen = new Map<string, number>();

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^(#{1,4})\s+(.+?)\s*#*\s*$/);
    if (!match) continue;
    const level = match[1].length;
    const rawText = match[2]
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, label) => label || t)
      .replace(/[*_~]+/g, '')
      .trim();
    if (!rawText) continue;
    const baseId = slugify(rawText);
    const count = seen.get(baseId) ?? 0;
    seen.set(baseId, count + 1);
    const id = count === 0 ? baseId : `${baseId}-${count}`;
    headings.push({ id, text: rawText, level });
  }
  return headings;
}

export function getWordCountAndReadTime(markdown: string): { words: number; readTime: string } {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_\-|[\]()]/g, ' ')
    .trim();
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const mins = Math.max(1, Math.ceil(words / 220));
  return { words, readTime: `${mins} min read` };
}

export function preprocessWikiLinks(markdown: string): string {
  // Replace [[Target Page]] or [[Target Page|Display Label]] outside fenced code blocks
  const segments = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment.replace(
        /\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g,
        (_match, rawTarget: string, rawLabel?: string) => {
          const target = rawTarget.trim();
          const label = (rawLabel || target).trim();
          const encoded = encodeURIComponent(target);
          return `[${label}](#wiki:${encoded})`;
        },
      );
    })
    .join('');
}

export function findPageByWikiTarget(pages: WikiPage[], target: string): WikiPage | undefined {
  const norm = target.trim().toLowerCase();
  const targetSlug = slugify(target);
  return pages.find(
    (p) =>
      p.title.toLowerCase() === norm ||
      p.slug.toLowerCase() === targetSlug ||
      p.path.toLowerCase() === norm ||
      p.path.replace(/\.(md|mdx|markdown)$/i, '').toLowerCase() === norm,
  );
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatAbsoluteDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function computeSearchSnippet(content: string, query: string): string {
  const clean = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`]/g, '')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, l) => l || t)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (!query.trim()) {
    return clean.slice(0, 140) + (clean.length > 140 ? '…' : '');
  }

  const lower = clean.toLowerCase();
  const idx = lower.indexOf(query.trim().toLowerCase());
  if (idx === -1) {
    return clean.slice(0, 140) + (clean.length > 140 ? '…' : '');
  }
  const start = Math.max(0, idx - 48);
  const end = Math.min(clean.length, idx + query.length + 92);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

export function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const a = oldText.split('\n');
  const b = newText.split('\n');

  // Guard very large files with a simple fallback
  if (a.length * b.length > 250000) {
    return b.map((text, idx) => ({
      type: 'context' as const,
      oldNum: idx + 1,
      newNum: idx + 1,
      text,
    }));
  }

  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ type: 'context', oldNum: i + 1, newNum: j + 1, text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: 'remove', oldNum: i + 1, newNum: null, text: a[i] });
      i++;
    } else {
      lines.push({ type: 'add', oldNum: null, newNum: j + 1, text: b[j] });
      j++;
    }
  }
  while (i < n) {
    lines.push({ type: 'remove', oldNum: i + 1, newNum: null, text: a[i] });
    i++;
  }
  while (j < m) {
    lines.push({ type: 'add', oldNum: null, newNum: j + 1, text: b[j] });
    j++;
  }
  return lines;
}

export function extractFrontmatterStripped(markdown: string): string {
  if (!markdown.startsWith('---\n')) return markdown;
  const end = markdown.indexOf('\n---\n', 4);
  if (end === -1) return markdown;
  return markdown.slice(end + 5).replace(/^\s+/, '');
}

export function sanitizeHref(url: string): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return trimmed;
    }
  } catch {
    return '#';
  }
  return '#';
}
