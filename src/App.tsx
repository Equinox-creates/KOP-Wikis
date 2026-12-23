import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Link2,
  Menu,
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
import { HistoryView } from './components/HistoryView';
import { DeploymentsView } from './components/DeploymentsView';
import { FeedbackView } from './components/FeedbackView';
import { TableOfContents } from './components/TableOfContents';

const THEME_STORAGE_KEY = 'folio-theme';

const FOLDER_ORDER = ['Overview', 'Guides', 'Deployment', 'Reference'];

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false,
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('wiki');
  const [activePageId, setActivePageId] = useState<string>(WIKI_PAGES[0]?.id ?? '');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarFilter, setSidebarFilter] = useState('');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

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

  // Global search shortcuts (Cmd/Ctrl+K or /)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (!inInput && !searchOpen && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  const markdownGuidePage = useMemo(
    () =>
      WIKI_PAGES.find((p) => p.path === 'docs/writing-markdown.md') || WIKI_PAGES[0] || null,
    [],
  );

  const handleSelectPage = (pageId: string) => {
    setActivePageId(pageId);
    setActiveTab('wiki');
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyPageLink = async () => {
    if (!currentPage) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#${currentPage.slug}`);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleDownloadMarkdown = () => {
    if (!currentPage) return;
    const blob = new Blob([currentPage.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentPage.path.split('/').pop() || `${currentPage.slug}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'wiki', label: 'Wiki' },
    { id: 'history', label: 'History' },
    { id: 'publishing', label: 'Publishing' },
    { id: 'markdown', label: 'Markdown' },
    { id: 'feedback', label: 'Feedback' },
  ];

  const renderSidebar = () => (
    <div className="flex h-full flex-col">
      {/* Sidebar Quick Filter */}
      <div className="px-4 pb-3 pt-5">
        <div className="flex items-center gap-2 rounded-lg border border-[#e0e5ed] bg-white px-2.5 py-2 transition-colors focus-within:border-[#0969da] focus-within:ring-2 focus-within:ring-[#0969da]/12 dark:border-[#222c3a] dark:bg-[#0d1219] dark:focus-within:border-[#58a6ff] dark:focus-within:ring-[#58a6ff]/15">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#7a8697] dark:text-[#6e7d91]" />
          <input
            type="text"
            value={sidebarFilter}
            onChange={(e) => setSidebarFilter(e.target.value)}
            placeholder="Filter pages…"
            aria-label="Filter wiki pages"
            className="w-full bg-transparent text-[13px] text-[#171c23] placeholder:text-[#8692a2] focus:outline-none dark:text-[#e6edf6] dark:placeholder:text-[#5d6c80]"
          />
          {sidebarFilter && (
            <button
              type="button"
              onClick={() => setSidebarFilter('')}
              aria-label="Clear filter"
              className="rounded p-0.5 text-[#7a8697] hover:text-[#171c23] dark:hover:text-[#f0f5fb]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Navigation Tree */}
      <div className="flex-1 overflow-y-auto px-3 pb-6">
        {groupedPages.length === 0 ? (
          <div className="px-3 py-10 text-center">
            <p className="text-[13px] font-medium text-[#394352] dark:text-[#c7d2e0]">
              No matches found
            </p>
            <p className="mt-1 text-xs text-[#717e90] dark:text-[#78879b]">
              Try clearing your filter.
            </p>
          </div>
        ) : (
          <nav aria-label="Wiki documentation" className="space-y-5">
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
                    <span className="text-[12px] font-semibold tracking-[0.01em] text-[#596575] transition-colors group-hover:text-[#171c23] dark:text-[#8896a8] dark:group-hover:text-[#dde6f2]">
                      {folder}
                    </span>
                    <span className="flex items-center gap-1.5 text-[#8a95a5] dark:text-[#667588]">
                      {isCollapsed && (
                        <span className="text-[11px] tabular-nums">{items.length}</span>
                      )}
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5 transition-transform" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 transition-transform" />
                      )}
                    </span>
                  </button>

                  {!isCollapsed && (
                    <ul className="ml-2 mt-1.5 space-y-0.5 border-l border-[#e3e8f0] pl-2.5 dark:border-[#1f2835]">
                      {items.map((page) => {
                        const isActive = activeTab === 'wiki' && currentPage?.id === page.id;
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
                              className={`flex w-full items-center rounded-md px-2.5 py-[7px] text-left text-[13.5px] leading-snug transition-colors ${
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

      {/* Sidebar Pinned Footer: Count + Segmented Appearance Switch */}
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
    <div className="flex min-h-screen flex-col bg-[#fafbfd] text-[#171c23] transition-colors duration-150 dark:bg-[#0c1016] dark:text-[#e6edf6]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#e3e8f0] bg-white/92 backdrop-blur-md dark:border-[#1d2633] dark:bg-[#0f141c]/92">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand wordmark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              if (WIKI_PAGES[0]) handleSelectPage(WIKI_PAGES[0].id);
            }}
            className="font-display text-[19px] font-bold tracking-tight text-[#11161c] whitespace-nowrap shrink-0 dark:text-[#f0f5fb]"
          >
            Folio
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav aria-label="Primary navigation" className="hidden h-full items-center gap-7 md:flex">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex h-full items-center text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#11161c] dark:text-[#f0f5fb]'
                      : 'text-[#5c687a] hover:text-[#11161c] dark:text-[#8c9aad] dark:hover:text-[#e6edf6]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0969da] dark:bg-[#58a6ff]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary utility action — Search */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="inline-flex items-center gap-3 rounded-lg border border-[#dbe1eb] bg-[#f7f9fc] px-3 py-1.5 text-xs text-[#596575] transition-colors hover:border-[#c3cddb] hover:bg-white hover:text-[#11161c] whitespace-nowrap shrink-0 dark:border-[#242e3c] dark:bg-[#141b25] dark:text-[#94a2b5] dark:hover:border-[#344257] dark:hover:bg-[#18212d] dark:hover:text-[#f0f5fb]"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search wiki…</span>
              <span className="sm:hidden">Search</span>
            </span>
            <kbd className="hidden rounded border border-[#e0e5ed] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#6d798b] md:inline dark:border-[#2c384a] dark:bg-[#0f141c] dark:text-[#8290a3]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Mobile sub-bar */}
        <div className="flex items-center justify-between gap-3 border-t border-[#eaeef4] px-4 py-2 lg:hidden dark:border-[#1a222d]">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open wiki navigation"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6dde8] bg-white px-2.5 py-1 text-xs font-medium text-[#3b4554] dark:border-[#263040] dark:bg-[#141b24] dark:text-[#c7d2e0]"
            >
              <Menu className="h-3.5 w-3.5" />
              <span>Pages</span>
            </button>
            <span className="truncate text-xs font-medium text-[#525e6f] dark:text-[#98a6b8]">
              {activeTab === 'wiki' ? currentPage?.title : navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#d6dde8] bg-white text-[#465161] dark:border-[#263040] dark:bg-[#141b24] dark:text-[#b4c0d0]"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        {/* Desktop Persistent Left Sidebar */}
        <aside className="hidden w-[276px] shrink-0 border-r border-[#e3e8f0] bg-[#f7f8fb] lg:block dark:border-[#1c2430] dark:bg-[#0e131a]">
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
            {renderSidebar()}
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 flex bg-[#0c1016]/50 backdrop-blur-[2px] lg:hidden"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSidebarOpen(false);
            }}
          >
            <div className="flex h-full w-[288px] flex-col border-r border-[#e1e6ee] bg-[#f7f8fb] shadow-2xl dark:border-[#242e3c] dark:bg-[#0e131a]">
              <div className="flex items-center justify-between border-b border-[#e5eaf1] px-4 py-3.5 dark:border-[#1e2733]">
                <span className="font-display text-sm font-semibold text-[#11161c] dark:text-[#f0f5fb]">
                  Navigation
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close navigation"
                  className="rounded-md p-1 text-[#687587] hover:bg-[#e8edf4] dark:text-[#8694a8] dark:hover:bg-[#1c2430]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex gap-4 overflow-x-auto border-b border-[#e5eaf1] px-4 md:hidden dark:border-[#1e2733]">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`border-b-2 py-2.5 text-xs font-medium whitespace-nowrap ${
                      activeTab === item.id
                        ? 'border-[#0969da] text-[#11161c] dark:border-[#58a6ff] dark:text-[#f0f5fb]'
                        : 'border-transparent text-[#647082] dark:text-[#8694a8]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="min-h-0 flex-1">{renderSidebar()}</div>
            </div>
          </div>
        )}

        {/* Center Content Viewport */}
        <main className="min-w-0 flex-1 px-6 py-9 sm:px-10 lg:px-14">
          {activeTab === 'wiki' && currentPage && (
            <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_220px]">
              <article className="min-w-0">
                {/* Quiet Breadcrumb & Document Meta */}
                <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeef4] pb-3.5 dark:border-[#1c2430]">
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

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyPageLink()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#dde3ed] bg-white px-2.5 py-1 text-xs font-medium text-[#465161] transition-colors hover:bg-[#f3f5f8] hover:text-[#11161c] dark:border-[#263140] dark:bg-[#131922] dark:text-[#a6b4c6] dark:hover:bg-[#1c2532] dark:hover:text-[#f0f5fb]"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#1a7f37] dark:text-[#3fb950]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3.5 w-3.5" />
                          <span>Copy link</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMarkdown}
                      title="Download Markdown file"
                      aria-label="Download Markdown file"
                      className="inline-flex items-center justify-center rounded-md border border-[#dde3ed] bg-white p-1.5 text-[#465161] transition-colors hover:bg-[#f3f5f8] hover:text-[#11161c] dark:border-[#263140] dark:bg-[#131922] dark:text-[#a6b4c6] dark:hover:bg-[#1c2532] dark:hover:text-[#f0f5fb]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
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

          {activeTab === 'history' && <HistoryView page={currentPage} />}

          {activeTab === 'publishing' && <DeploymentsView />}

          {activeTab === 'feedback' && <FeedbackView />}

          {activeTab === 'markdown' && markdownGuidePage && (
            <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_220px]">
              <article className="min-w-0">
                <MarkdownRenderer
                  content={markdownGuidePage.content}
                  pages={WIKI_PAGES}
                  onSelectPage={handleSelectPage}
                />
              </article>
              <TableOfContents headings={extractHeadings(markdownGuidePage.content)} />
            </div>
          )}
        </main>
      </div>

      <SearchModal
        open={searchOpen}
        pages={WIKI_PAGES}
        onClose={() => setSearchOpen(false)}
        onSelectPage={handleSelectPage}
      />
    </div>
  );
}
