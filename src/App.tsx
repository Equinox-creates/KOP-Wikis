import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Download,
  HelpCircle,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { ActiveTab, WikiPage } from './types/wiki';
import { WIKI_PAGES } from './lib/defaultWiki';
import {
  extractHeadings,
  formatRelativeDate,
  getWordCountAndReadTime,
} from './lib/wikiUtils';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { SearchModal } from './components/SearchModal';
import { FeedbackView } from './components/FeedbackView';
import { TableOfContents } from './components/TableOfContents';
import { ExternalLinkModal } from './components/ExternalLinkModal';

const THEME_STORAGE_KEY = 'kop-theme';

const FOLDER_ORDER = ['Overview', 'Bot', 'Support'];

function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/\r\n/g, '\n')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, t: string, label?: string) => label || t)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/```[^\n]*\n?/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const MENU_SLUGS = new Set(['feedback']);

function parseCurrentRoute(pages: WikiPage[]): {
  basePath: string;
  tab: ActiveTab;
  pageId: string;
  slug: string;
} {
  const defaultPage = pages[0] ?? null;
  const fallback = {
    basePath: '',
    tab: 'wiki' as ActiveTab,
    pageId: defaultPage?.id ?? '',
    slug: defaultPage?.slug ?? 'home',
  };
  if (typeof window === 'undefined') return fallback;

  const pageBySlug = new Map<string, WikiPage>();
  for (const p of pages) {
    pageBySlug.set(p.slug.toLowerCase(), p);
  }
  const knownSlugs = new Set<string>([
    ...Array.from(pageBySlug.keys()),
    ...Array.from(MENU_SLUGS),
    'wiki',
  ]);

  let pathname = window.location.pathname || '/';
  // Strip trailing index.html or slashes
  pathname = pathname.replace(/\/index\.html$/i, '').replace(/\/+$/, '');
  const segments = pathname.split('/').filter(Boolean);

  let routeSlug = '';
  let baseSegments = segments;

  if (segments.length > 0) {
    const last = segments[segments.length - 1].toLowerCase();
    if (knownSlugs.has(last)) {
      routeSlug = last;
      baseSegments = segments.slice(0, -1);
    }
  }

  const basePath = baseSegments.length > 0 ? `/${baseSegments.join('/')}` : '';

  if (routeSlug === 'feedback') {
    return {
      basePath,
      tab: 'feedback',
      pageId: defaultPage?.id ?? '',
      slug: 'feedback',
    };
  }

  if (routeSlug === 'history') {
    const hist = pageBySlug.get('history') ?? defaultPage;
    return {
      basePath,
      tab: 'history',
      pageId: hist?.id ?? '',
      slug: 'history',
    };
  }

  if (routeSlug === 'faq') {
    const faq = pageBySlug.get('faq') ?? defaultPage;
    return {
      basePath,
      tab: 'faq',
      pageId: faq?.id ?? '',
      slug: 'faq',
    };
  }

  if (routeSlug && routeSlug !== 'wiki') {
    const matched = pageBySlug.get(routeSlug);
    if (matched) {
      return {
        basePath,
        tab: 'wiki',
        pageId: matched.id,
        slug: matched.slug,
      };
    }
  }

  return {
    basePath,
    tab: 'wiki',
    pageId: defaultPage?.id ?? '',
    slug: defaultPage?.slug ?? 'home',
  };
}

export default function App() {
  const initialRoute = useMemo(() => parseCurrentRoute(WIKI_PAGES), []);
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false,
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [activePageId, setActivePageId] = useState<string>(initialRoute.pageId);
  const [basePath] = useState<string>(initialRoute.basePath);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarFilter, setSidebarFilter] = useState('');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [externalLinkUrl, setExternalLinkUrl] = useState<string | null>(null);
  const [pendingSearchMatch, setPendingSearchMatch] = useState<{
    query: string;
    token: number;
  } | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const searchHighlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (searchHighlightTimerRef.current !== null) {
        window.clearTimeout(searchHighlightTimerRef.current);
      }
    };
  }, []);

  // Intercept clicks on any external link to show an animated confirmation modal
  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.dataset.externalConfirmed === 'true') return;
      const rawHref = anchor.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:')
      ) {
        return;
      }
      try {
        const parsed = new URL(rawHref, window.location.href);
        if (
          (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
          parsed.origin !== window.location.origin
        ) {
          e.preventDefault();
          e.stopPropagation();
          setExternalLinkUrl(parsed.href);
        }
      } catch {
        // Ignore malformed URLs
      }
    };
    document.addEventListener('click', onDocumentClick, true);
    return () => document.removeEventListener('click', onDocumentClick, true);
  }, []);

  const pushRouteUrl = (slug: string, replace = false) => {
    if (typeof window === 'undefined') return;
    const cleanSlug = slug.replace(/^\/+|\/+$/g, '') || 'home';
    const nextPath = `${basePath}/${cleanSlug}`;
    const fullTarget = `${nextPath}${window.location.search}`;
    if (window.location.pathname === nextPath) return;
    if (replace) {
      window.history.replaceState(null, '', fullTarget);
    } else {
      window.history.pushState(null, '', fullTarget);
    }
  };

  // Ensure initial URL shows /<page> cleanly so it can be copied and shared right away
  useEffect(() => {
    pushRouteUrl(initialRoute.slug, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep browser Back / Forward synced with active tab and page
  useEffect(() => {
    const onPopState = () => {
      const next = parseCurrentRoute(WIKI_PAGES);
      setActiveTab(next.tab);
      setActivePageId(next.pageId);
      setSidebarOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Lock body scroll and support Escape key when mobile drawer is open
  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

  // Keep <html class="dark"> and localStorage synced
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage restrictions
    }
  }, [darkMode]);

  const isMac = useMemo(
    () =>
      typeof navigator !== 'undefined' &&
      /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || ''),
    [],
  );

  // Global search shortcuts (Cmd/Ctrl+K, K, or /)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable),
      );
      const key = (e.key || '').toLowerCase();

      if ((e.metaKey || e.ctrlKey) && key === 'k') {
        e.preventDefault();
        e.stopPropagation();
        setSearchOpen((prev) => !prev);
      } else if (!inInput && !e.metaKey && !e.ctrlKey && !e.altKey && (key === 'k' || key === '/')) {
        if (!searchOpen) {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [searchOpen]);

  // Group pages cleanly into sections
  const groupedPages = useMemo(() => {
    const q = sidebarFilter.trim().toLowerCase();
    const filtered = q
      ? WIKI_PAGES.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.folder.toLowerCase().includes(q) ||
            p.path.toLowerCase().includes(q),
        )
      : WIKI_PAGES;

    const map = new Map<string, WikiPage[]>();
    for (const page of filtered) {
      const key = page.folder || 'Overview';
      const list = map.get(key) ?? [];
      list.push(page);
      map.set(key, list);
    }

    return Array.from(map.entries()).sort(([a], [b]) => {
      const idxA = FOLDER_ORDER.indexOf(a);
      const idxB = FOLDER_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [sidebarFilter]);

  const orderedPages = useMemo(
    () => groupedPages.flatMap(([, items]) => items),
    [groupedPages],
  );

  const currentPage = useMemo(
    () => WIKI_PAGES.find((p) => p.id === activePageId) || WIKI_PAGES[0] || null,
    [activePageId],
  );

  const historyPage = useMemo(
    () => WIKI_PAGES.find((p) => p.path === 'content/history.md') || WIKI_PAGES[0] || null,
    [],
  );

  const faqPage = useMemo(
    () => WIKI_PAGES.find((p) => p.path === 'content/faq.md') || WIKI_PAGES[0] || null,
    [],
  );

  const currentIdx = currentPage
    ? orderedPages.findIndex((p) => p.id === currentPage.id)
    : -1;
  const prevPage = currentIdx > 0 ? orderedPages[currentIdx - 1] : null;
  const nextPage =
    currentIdx >= 0 && currentIdx < orderedPages.length - 1
      ? orderedPages[currentIdx + 1]
      : null;

  const headings = useMemo(
    () => (currentPage ? extractHeadings(currentPage.content) : []),
    [currentPage],
  );

  const pageStats = useMemo(
    () =>
      currentPage
        ? getWordCountAndReadTime(currentPage.content)
        : { words: 0, readTime: '1 min read' },
    [currentPage],
  );

  useEffect(() => {
    let pageLabel = 'Home';
    if (activeTab === 'feedback') pageLabel = 'Feedback & Support';
    else if (activeTab === 'history') pageLabel = historyPage?.title ?? 'History';
    else if (activeTab === 'faq') pageLabel = faqPage?.title ?? 'FAQ';
    else if (currentPage) pageLabel = currentPage.title;
    document.title = `${pageLabel} — KOP Wiki & Support`;
  }, [activeTab, currentPage, historyPage, faqPage]);

  const handleSelectPage = (pageId: string, searchQuery?: string) => {
    const target = WIKI_PAGES.find((p) => p.id === pageId);
    setActivePageId(pageId);
    setActiveTab('wiki');
    if (target) {
      pushRouteUrl(target.slug);
    }
    setSidebarOpen(false);
    const cleanedQuery = (searchQuery || '').trim();
    if (cleanedQuery) {
      setPendingSearchMatch({ query: cleanedQuery, token: Date.now() });
    } else {
      setPendingSearchMatch(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Smoothly scroll to and briefly highlight the matched keyword inside the rendered page
  useEffect(() => {
    if (!pendingSearchMatch || activeTab !== 'wiki') return;
    const term = pendingSearchMatch.query;
    const lowerTerm = term.toLowerCase();

    const timer = window.setTimeout(() => {
      const container = articleRef.current;
      if (!container) return;

      if (searchHighlightTimerRef.current !== null) {
        window.clearTimeout(searchHighlightTimerRef.current);
        searchHighlightTimerRef.current = null;
      }

      // Remove any previous highlight marks
      container.querySelectorAll('mark.kop-search-hit').forEach((existing) => {
        const parent = existing.parentNode;
        if (!parent) return;
        parent.replaceChild(document.createTextNode(existing.textContent || ''), existing);
        parent.normalize();
      });

      // Walk text nodes inside the article body (skip scripts/styles)
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const tag = parent.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') {
            return NodeFilter.FILTER_REJECT;
          }
          const text = node.nodeValue || '';
          return text.toLowerCase().includes(lowerTerm)
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_SKIP;
        },
      });

      const matchedNode = walker.nextNode() as Text | null;
      if (!matchedNode || !matchedNode.nodeValue) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setPendingSearchMatch(null);
        return;
      }

      const fullText = matchedNode.nodeValue;
      const matchIndex = fullText.toLowerCase().indexOf(lowerTerm);
      if (matchIndex < 0) {
        setPendingSearchMatch(null);
        return;
      }

      const before = fullText.slice(0, matchIndex);
      const exact = fullText.slice(matchIndex, matchIndex + term.length);
      const after = fullText.slice(matchIndex + term.length);

      const mark = document.createElement('mark');
      mark.className = 'kop-search-hit';
      mark.textContent = exact;

      const frag = document.createDocumentFragment();
      if (before) frag.appendChild(document.createTextNode(before));
      frag.appendChild(mark);
      if (after) frag.appendChild(document.createTextNode(after));

      const parent = matchedNode.parentNode;
      if (parent) {
        parent.replaceChild(frag, matchedNode);
        mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchHighlightTimerRef.current = window.setTimeout(() => {
          searchHighlightTimerRef.current = null;
          if (!mark.parentNode) return;
          const p = mark.parentNode;
          p.replaceChild(document.createTextNode(mark.textContent || ''), mark);
          p.normalize();
        }, 3200);
      }

      setPendingSearchMatch(null);
    }, 60);

    return () => {
      window.clearTimeout(timer);
    };
  }, [pendingSearchMatch, activeTab, activePageId]);

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === 'feedback') {
      pushRouteUrl('feedback');
    } else if (tab === 'history') {
      pushRouteUrl('history');
      if (historyPage) setActivePageId(historyPage.id);
    } else if (tab === 'faq') {
      pushRouteUrl('faq');
      if (faqPage) setActivePageId(faqPage.id);
    } else {
      pushRouteUrl(currentPage?.slug || 'home');
    }
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadText = (targetPage: WikiPage | null = currentPage) => {
    if (!targetPage) return;
    const plain = markdownToPlainText(targetPage.content);
    const header = `KOP — wiki & Support\n${targetPage.title}\n${'='.repeat(Math.max(18, targetPage.title.length))}\n\n`;
    const blob = new Blob([header + plain + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const baseName = (targetPage.path.split('/').pop() || targetPage.slug).replace(
      /\.(md|mdx|markdown)$/i,
      '',
    );
    a.download = `${baseName}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'wiki', label: 'Wiki', icon: <BookOpen className="h-4 w-4 shrink-0" /> },
    { id: 'faq', label: 'FAQ', icon: <HelpCircle className="h-4 w-4 shrink-0" /> },
    { id: 'feedback', label: 'Feedback', icon: <MessageSquare className="h-4 w-4 shrink-0" /> },
  ];

  const renderSidebar = () => (
    <div className="flex h-full flex-col">
      {/* Primary Left Navigation Bar */}
      <div className="border-b border-[#e5eaf1] px-3 pb-3.5 pt-4 dark:border-[#1c2430]">
        <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-[0.02em] text-[#6d798b] dark:text-[#7a889c]">
          Menu
        </p>
        <nav aria-label="Primary navigation" className="space-y-0.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`relative flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[14px] transition-colors lg:min-h-0 lg:text-[13.5px] ${
                  isActive
                    ? 'bg-[#ebf3fe] font-semibold text-[#0969da] dark:bg-[#162336] dark:text-[#6cb6ff]'
                    : 'font-medium text-[#3b4554] hover:bg-[#eef2f7] hover:text-[#11161c] dark:text-[#aebacb] dark:hover:bg-[#161e2a] dark:hover:text-[#edf2f8]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-[#0969da] dark:bg-[#58a6ff]"
                  />
                )}
                <span
                  className={
                    isActive
                      ? 'text-[#0969da] dark:text-[#6cb6ff]'
                      : 'text-[#6d798b] dark:text-[#7a899d]'
                  }
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Quick Filter */}
      <div className="px-3.5 pb-2.5 pt-3.5">
        <div className="flex items-center gap-2 rounded-lg border border-[#e0e5ed] bg-white px-2.5 py-2 transition-colors focus-within:border-[#0969da] focus-within:ring-2 focus-within:ring-[#0969da]/12 lg:py-1.5 dark:border-[#222c3a] dark:bg-[#0d1219] dark:focus-within:border-[#58a6ff] dark:focus-within:ring-[#58a6ff]/15">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#7a8697] dark:text-[#6e7d91]" />
          <input
            type="text"
            value={sidebarFilter}
            onChange={(e) => setSidebarFilter(e.target.value)}
            placeholder="Filter pages…"
            aria-label="Filter wiki pages"
            className="w-full bg-transparent text-[16px] text-[#171c23] placeholder:text-[#8692a2] focus:outline-none lg:text-[12.5px] dark:text-[#e6edf6] dark:placeholder:text-[#5d6c80]"
          />
          {sidebarFilter && (
            <button
              type="button"
              onClick={() => setSidebarFilter('')}
              aria-label="Clear filter"
              className="rounded p-0.5 text-[#7a8697] hover:text-[#171c23] dark:hover:text-[#f0f5fb]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Documentation Pages Tree */}
      <div className="flex-1 overflow-y-auto px-3 pb-6 pt-1">
        {groupedPages.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-[13px] font-medium text-[#394352] dark:text-[#c7d2e0]">
              No matches found
            </p>
            <p className="mt-1 text-xs text-[#717e90] dark:text-[#78879b]">
              Try clearing your filter.
            </p>
          </div>
        ) : (
          <nav aria-label="KOP bot documentation" className="space-y-4">
            {groupedPages.map(([folder, items]) => {
              const isCollapsed = Boolean(collapsedFolders[folder]) && !sidebarFilter;
              return (
                <section key={folder}>
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedFolders((prev) => ({
                        ...prev,
                        [folder]: !prev[folder],
                      }))
                    }
                    className="group flex w-full items-center justify-between rounded-md px-2 py-1 text-left transition-colors hover:text-[#11161c] dark:hover:text-[#f0f5fb]"
                  >
                    <span className="text-[11.5px] font-semibold tracking-[0.01em] text-[#596575] transition-colors group-hover:text-[#171c23] dark:text-[#8896a8] dark:group-hover:text-[#dde6f2]">
                      {folder}
                    </span>
                    <span className="flex items-center gap-1.5 text-[#8a95a5] dark:text-[#667588]">
                      {isCollapsed && (
                        <span className="text-[11px] tabular-nums">{items.length}</span>
                      )}
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>

                  {!isCollapsed && (
                    <ul className="ml-2 mt-1 space-y-0.5 border-l border-[#e3e8f0] pl-2.5 dark:border-[#1f2835]">
                      {items.map((page) => {
                        const isActive =
                          (activeTab === 'wiki' && currentPage?.id === page.id) ||
                          (activeTab === 'history' && historyPage?.id === page.id) ||
                          (activeTab === 'faq' && faqPage?.id === page.id);
                        return (
                          <li key={page.id} className="relative">
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute -left-[11px] top-1.5 bottom-1.5 w-[1.5px] rounded-full bg-[#0969da] dark:bg-[#58a6ff]"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => handleSelectPage(page.id)}
                              className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-[13px] leading-snug transition-colors ${
                                isActive
                                  ? 'bg-[#ebf3fe] font-semibold text-[#0969da] dark:bg-[#162336] dark:text-[#6cb6ff]'
                                  : 'font-normal text-[#3b4554] hover:bg-[#eef2f7] hover:text-[#11161c] dark:text-[#a8b5c6] dark:hover:bg-[#161e2a] dark:hover:text-[#edf2f8]'
                              }`}
                            >
                              <span className="truncate">{page.title}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </nav>
        )}
      </div>

      {/* Sidebar Pinned Footer: Page Count + Segmented Appearance Switch */}
      <div className="border-t border-[#e5eaf1] px-4 py-3.5 dark:border-[#1c2430]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-[#677385] dark:text-[#7f8ea3]">
            {WIKI_PAGES.length} {WIKI_PAGES.length === 1 ? 'page' : 'pages'}
          </span>

          <div
            role="group"
            aria-label="Color theme"
            className="inline-flex items-center rounded-lg bg-[#eaeef4] p-0.5 dark:bg-[#161e29]"
          >
            <button
              type="button"
              onClick={() => setDarkMode(false)}
              aria-pressed={!darkMode}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-all ${
                !darkMode
                  ? 'bg-white text-[#11161c] shadow-sm'
                  : 'text-[#677385] hover:text-[#11161c] dark:text-[#8896a8] dark:hover:text-[#edf2f8]'
              }`}
            >
              <Sun className="h-3 w-3" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode(true)}
              aria-pressed={darkMode}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-all ${
                darkMode
                  ? 'bg-[#263141] text-[#f0f5fb] shadow-sm'
                  : 'text-[#5c687a] hover:text-[#11161c]'
              }`}
            >
              <Moon className="h-3 w-3" />
              <span>Dark</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#fafbfd] text-[#171c23] transition-colors duration-150 dark:bg-[#0c1016] dark:text-[#e6edf6]">
      {/* Sticky Top Header: Brand + Top Menu Tabs + Search */}
      <header className="sticky top-0 z-30 border-b border-[#e3e8f0] bg-white/95 backdrop-blur-md dark:border-[#1d2633] dark:bg-[#0f141c]/95">
        <div className="flex h-14 w-full items-center justify-between gap-3 px-3.5 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center">
          {/* Left: Mobile Menu Trigger + Brand */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={sidebarOpen}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#d6dde8] bg-white text-[#3b4554] transition-colors active:scale-95 hover:bg-[#f3f5f8] lg:hidden dark:border-[#263040] dark:bg-[#141b24] dark:text-[#c7d2e0] dark:hover:bg-[#1c2532]"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <a
              href={`${basePath}/home`}
              onClick={(e) => {
                e.preventDefault();
                if (WIKI_PAGES[0]) handleSelectPage(WIKI_PAGES[0].id);
              }}
              className="flex shrink-0 items-baseline gap-1.5 whitespace-nowrap"
            >
              <span className="font-display text-[21px] font-bold tracking-tight text-[#11161c] sm:text-[22px] dark:text-[#f0f5fb]">
                KOP
              </span>
              <span className="text-[11px] font-medium text-[#647082] sm:text-[11.5px] dark:text-[#8694a8]">
                wiki &amp; Support
              </span>
            </a>
          </div>

          {/* Middle: Centered Desktop Top Navigation Tabs */}
          <nav
            aria-label="Top navigation tabs"
            className="hidden h-14 items-stretch justify-center gap-1 lg:flex"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelectTab(item.id)}
                  className={`relative inline-flex items-center gap-1.5 whitespace-nowrap px-4 text-[13px] transition-colors ${
                    isActive
                      ? 'font-semibold text-[#11161c] dark:text-[#f0f5fb]'
                      : 'font-medium text-[#596575] hover:text-[#11161c] dark:text-[#94a2b5] dark:hover:text-[#edf2f8]'
                  }`}
                >
                  <span
                    className={
                      isActive
                        ? 'text-[#0969da] dark:text-[#58a6ff]'
                        : 'text-[#7a8697] dark:text-[#6f7e93]'
                    }
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute right-3 bottom-0 left-3 h-[2px] rounded-full bg-[#0969da] dark:bg-[#58a6ff]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Search + Mobile Theme Toggle */}
          <div className="flex shrink-0 items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search docs"
              className="inline-flex h-10 w-10 items-center justify-center whitespace-nowrap rounded-lg border border-[#dbe1eb] bg-[#f7f9fc] p-0 text-xs text-[#596575] transition-colors active:scale-95 hover:border-[#c3cddb] hover:bg-white hover:text-[#11161c] sm:h-auto sm:w-auto sm:gap-2.5 sm:px-3 sm:py-1.5 dark:border-[#242e3c] dark:bg-[#141b25] dark:text-[#94a2b5] dark:hover:border-[#344257] dark:hover:bg-[#18212d] dark:hover:text-[#f0f5fb]"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Search docs…</span>
              </span>
              <kbd className="hidden rounded border border-[#e0e5ed] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#6d798b] md:inline dark:border-[#2c384a] dark:bg-[#0f141c] dark:text-[#8290a3]">
                {isMac ? '⌘K' : 'Ctrl K'}
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#dbe1eb] bg-[#f7f9fc] text-[#465161] transition-colors active:scale-95 lg:hidden dark:border-[#242e3c] dark:bg-[#141b25] dark:text-[#b4c0d0]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Centered Scrollable Top Tabs Strip */}
        <nav
          aria-label="Mobile navigation tabs"
          className="no-scrollbar flex items-center justify-center gap-1 overflow-x-auto border-t border-[#eaeef4] px-3 lg:hidden dark:border-[#1a222e]"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelectTab(item.id)}
                className={`relative inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[13px] transition-colors ${
                  isActive
                    ? 'font-semibold text-[#0969da] dark:text-[#58a6ff]'
                    : 'font-medium text-[#596575] active:text-[#11161c] dark:text-[#94a2b5] dark:active:text-[#edf2f8]'
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[#0969da] dark:bg-[#58a6ff]"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Layout: Full-height Left Navigation Sidebar + Reading Area */}
      <div className="flex w-full flex-1">
        {/* Desktop Persistent Left Sidebar */}
        <aside className="hidden w-[276px] shrink-0 border-r border-[#e3e8f0] bg-[#f7f8fb] lg:block dark:border-[#1c2430] dark:bg-[#0e131a]">
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
            {renderSidebar()}
          </div>
        </aside>

        {/* Mobile Left Navigation Drawer (Smooth Fade + Slide Transition) */}
        <div
          aria-hidden={!sidebarOpen}
          className={`fixed inset-0 z-40 flex lg:hidden ${
            sidebarOpen ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {/* Dimmed Backdrop */}
          <div
            onClick={() => setSidebarOpen(false)}
            className={`absolute inset-0 bg-[#0c1016]/55 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
              sidebarOpen ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Sliding Drawer Panel */}
          <div
            role="dialog"
            aria-modal={sidebarOpen}
            aria-label="Navigation menu"
            className={`relative z-10 flex h-full w-[min(84vw,300px)] flex-col border-r border-[#e1e6ee] bg-[#f7f8fb] shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform dark:border-[#242e3c] dark:bg-[#0e131a] ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[#e5eaf1] px-4 py-3 dark:border-[#1e2733]">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-lg font-bold tracking-tight text-[#11161c] dark:text-[#f0f5fb]">
                  KOP
                </span>
                <span className="text-[11px] font-medium text-[#647082] dark:text-[#8694a8]">
                  wiki &amp; Support
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#687587] transition-colors active:scale-95 hover:bg-[#e8edf4] dark:text-[#8694a8] dark:hover:bg-[#1c2430]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="min-h-0 flex-1">{renderSidebar()}</div>
          </div>
        </div>

        {/* Center Content Viewport */}
        <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-8 sm:pt-8 lg:px-14 lg:py-9">
          <div className="mx-auto max-w-[1100px]">
            {activeTab === 'wiki' && currentPage && (
              <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_220px] xl:gap-12">
                <article ref={articleRef} className="min-w-0">
                  {/* Quiet Breadcrumb & Document Meta + Download .txt */}
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#eaeef4] pb-3.5 sm:mb-7 dark:border-[#1c2430]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-[#647082] dark:text-[#8694a8]">
                      <span>{currentPage.folder || 'Overview'}</span>
                      <span aria-hidden="true">/</span>
                      <span className="font-mono text-[11.5px] text-[#465161] dark:text-[#a2b0c2]">
                        {currentPage.path}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Updated {formatRelativeDate(currentPage.updatedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pageStats.readTime}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownloadText(currentPage)}
                      title="Download as text file (.txt)"
                      aria-label="Download as text file"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#dde3ed] bg-white px-2.5 py-1 text-xs font-medium text-[#465161] transition-colors hover:bg-[#f3f5f8] hover:text-[#11161c] dark:border-[#263140] dark:bg-[#131922] dark:text-[#a6b4c6] dark:hover:bg-[#1c2532] dark:hover:text-[#f0f5fb]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download .txt</span>
                    </button>
                  </div>

                  <MarkdownRenderer
                    content={currentPage.content}
                    pages={WIKI_PAGES}
                    onSelectPage={handleSelectPage}
                  />

                  {/* Previous / Next Page Navigation */}
                  {(prevPage || nextPage) && (
                    <div className="mt-14 grid gap-3 border-t border-[#e5eaf1] pt-7 sm:grid-cols-2 dark:border-[#1e2733]">
                      {prevPage ? (
                        <button
                          type="button"
                          onClick={() => handleSelectPage(prevPage.id)}
                          className="group flex flex-col items-start rounded-xl border border-[#e1e6ee] bg-white px-5 py-4 text-left transition-colors hover:border-[#0969da]/50 dark:border-[#222b38] dark:bg-[#111720] dark:hover:border-[#58a6ff]/50"
                        >
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#687587] dark:text-[#8290a3]">
                            <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
                            Previous
                          </span>
                          <span className="mt-1 text-sm font-semibold text-[#11161c] transition-colors group-hover:text-[#0969da] dark:text-[#e6edf6] dark:group-hover:text-[#58a6ff]">
                            {prevPage.title}
                          </span>
                        </button>
                      ) : (
                        <div />
                      )}

                      {nextPage && (
                        <button
                          type="button"
                          onClick={() => handleSelectPage(nextPage.id)}
                          className="group flex flex-col items-end rounded-xl border border-[#e1e6ee] bg-white px-5 py-4 text-right transition-colors hover:border-[#0969da]/50 dark:border-[#222b38] dark:bg-[#111720] dark:hover:border-[#58a6ff]/50"
                        >
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#687587] dark:text-[#8290a3]">
                            Next
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                          <span className="mt-1 text-sm font-semibold text-[#11161c] transition-colors group-hover:text-[#0969da] dark:text-[#e6edf6] dark:group-hover:text-[#58a6ff]">
                            {nextPage.title}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </article>

                <TableOfContents headings={headings} />
              </div>
            )}

            {activeTab === 'history' && historyPage && (
              <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_220px]">
                <article className="min-w-0">
                  <div className="mb-7 flex items-center justify-end border-b border-[#eaeef4] pb-3.5 dark:border-[#1c2430]">
                    <button
                      type="button"
                      onClick={() => handleDownloadText(historyPage)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#dde3ed] bg-white px-2.5 py-1 text-xs font-medium text-[#465161] transition-colors hover:bg-[#f3f5f8] hover:text-[#11161c] dark:border-[#263140] dark:bg-[#131922] dark:text-[#a6b4c6] dark:hover:bg-[#1c2532] dark:hover:text-[#f0f5fb]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download .txt</span>
                    </button>
                  </div>
                  <MarkdownRenderer
                    content={historyPage.content}
                    pages={WIKI_PAGES}
                    onSelectPage={handleSelectPage}
                  />
                </article>
                <TableOfContents headings={extractHeadings(historyPage.content)} />
              </div>
            )}

            {activeTab === 'faq' && faqPage && (
              <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_220px]">
                <article className="min-w-0">
                  <div className="mb-7 flex items-center justify-end border-b border-[#eaeef4] pb-3.5 dark:border-[#1c2430]">
                    <button
                      type="button"
                      onClick={() => handleDownloadText(faqPage)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#dde3ed] bg-white px-2.5 py-1 text-xs font-medium text-[#465161] transition-colors hover:bg-[#f3f5f8] hover:text-[#11161c] dark:border-[#263140] dark:bg-[#131922] dark:text-[#a6b4c6] dark:hover:bg-[#1c2532] dark:hover:text-[#f0f5fb]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download .txt</span>
                    </button>
                  </div>
                  <MarkdownRenderer
                    content={faqPage.content}
                    pages={WIKI_PAGES}
                    onSelectPage={handleSelectPage}
                  />
                </article>
                <TableOfContents headings={extractHeadings(faqPage.content)} />
              </div>
            )}

            {activeTab === 'feedback' && <FeedbackView />}
          </div>
        </main>
      </div>

      <SearchModal
        open={searchOpen}
        pages={WIKI_PAGES}
        onClose={() => setSearchOpen(false)}
        onSelectPage={handleSelectPage}
      />

      <ExternalLinkModal
        url={externalLinkUrl}
        onClose={() => setExternalLinkUrl(null)}
      />
    </div>
  );
}
