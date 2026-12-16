'use client';

import { useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FolderTree } from '@/components/save/FolderTree';
import { FeedbackLink } from '@/components/layout/FeedbackLink';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { LATEST_CHANGELOG_DATE } from '@/lib/changelog';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useTabsStore } from '@/stores/tabsStore';
import { useUIStore } from '@/stores/uiStore';
import { useSearchStore } from '@/stores/searchStore';
import { SearchIcon, SearchPanel } from '@/components/search/SearchPanel';
import { toast } from 'sonner';
import { useAppStrings, format } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import {
  closeCompare,
  currentSource,
  deleteDocumentWithHistory,
  fillCompareSide,
  isPickingSide,
  openCompare,
  sourceDocumentId,
  startCompare,
  versionCountForDelete,
} from '@/lib/history/actions';
import type { Document, DropPosition } from '@/stores/documentsStore';

function HamburgerIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

/** Two halves of a page: the same icon as "Compare with another document". */
function CompareIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M12 3v18" />
    </svg>
  );
}

/** Line icons for the site links, 24×24 stroke paths. */
const LINK_ICONS = {
  // Tools
  markdownToPdf: 'M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  markdownPrint: 'M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z',
  markdownEditor: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',
  hwpViewer: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z',
  hwpToMarkdown: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4',
  chatgptToPdf: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
  github: 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4',
  // Learn
  guide: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
  cheatsheet: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
  presets: 'M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01',
  feedback: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  // Sparkles: "what's new"
  changelog: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z',
  // Three dots: the rail's "More" toggle
  more: 'M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z',
  blog: 'M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z',
} as const;

/** A headed link list in the expanded sidebar that folds from its heading. */
function FoldableLinks({
  id,
  heading,
  open,
  onToggle,
  className,
  children,
}: {
  id: string;
  heading: string;
  open: boolean;
  onToggle: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <nav aria-label={heading} className={className}>
      <h2 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--ui-text-muted)]">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          className="-mx-1 flex w-[calc(100%+0.5rem)] items-center gap-1 rounded px-1 py-0.5 text-left uppercase tracking-wide hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
        >
          <svg
            className={`h-3 w-3 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          {heading}
        </button>
      </h2>
      {/* Hidden rather than removed, so the links stay in the page for crawlers. */}
      <div id={id} hidden={!open}>
        {children}
      </div>
    </nav>
  );
}

/**
 * Links to the rest of the site. The home page is the editor alone, so this
 * is where it links out to the tool landing pages, guides and presets — for
 * visitors, and for crawlers, which is why the collapsed rail (the default,
 * and what the server renders) carries them all as icon links too, folded
 * behind a "More" button. The home page is the site's strongest page; without
 * these links the landing pages are reachable only through each other's
 * footers.
 */
function SiteLinks({ collapsed }: { collapsed: boolean }) {
  const params = useParams();
  const locale = (params?.locale as string) || 'en';
  const strings = useAppStrings();
  const t = strings.sidebar;
  const [railMoreOpen, setRailMoreOpen] = useState(false);
  const toolsOpen = useUIStore((s) => s.isSidebarToolsOpen);
  const toggleTools = useUIStore((s) => s.toggleSidebarTools);
  const linksOpen = useUIStore((s) => s.isSidebarLinksOpen);
  const toggleLinks = useUIStore((s) => s.toggleSidebarLinks);
  const tools = [
    { key: 'markdownToPdf', href: `/${locale}/markdown-to-pdf` },
    { key: 'markdownPrint', href: `/${locale}/markdown-print` },
    { key: 'markdownEditor', href: `/${locale}/markdown-editor` },
    { key: 'hwpViewer', href: `/${locale}/hwp-viewer` },
    { key: 'hwpToMarkdown', href: `/${locale}/hwp-to-markdown` },
    { key: 'chatgptToPdf', href: `/${locale}/chatgpt-to-pdf` },
    { key: 'github', href: `/${locale}/github` },
  ] as const;
  const changelogHref = `/${locale}/changelog#${LATEST_CHANGELOG_DATE}`;
  // "2026-11-20" → "2026.11.20": a plain, locale-neutral date, the same on the
  // server and the client.
  const latestUpdate = LATEST_CHANGELOG_DATE.replaceAll('-', '.');
  const main = [
    { key: 'guide', href: `/${locale}/guide` },
    { key: 'cheatsheet', href: `/${locale}/cheatsheet` },
    { key: 'presets', href: `/${locale}/presets` },
    { key: 'blog', href: `/${locale}/blog` },
  ] as const;

  if (collapsed) {
    const iconLink = ({ key, href }: (typeof tools)[number] | (typeof main)[number]) => (
      <Link
        key={key}
        href={href}
        title={t[key]}
        aria-label={t[key]}
        className="flex h-8 w-8 items-center justify-center rounded text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={LINK_ICONS[key]} />
        </svg>
      </Link>
    );
    return (
      <div className="mt-auto flex min-h-0 flex-col items-center gap-1 pb-2">
        {/*
          Hidden rather than removed, so the links stay in the page for
          crawlers. The attribute sits on a wrapper with no display class of
          its own, which would otherwise override it. On a short window the
          list scrolls, so the button that folds it never leaves the screen.
        */}
        <div id="sidebar-rail-more" hidden={!railMoreOpen} className="min-h-0 overflow-y-auto scrollbar-none">
          <div className="flex flex-col items-center gap-1">
            <nav aria-label={t.toolsHeading} className="flex flex-col items-center gap-1">
              {tools.map(iconLink)}
            </nav>
            <span className="my-1 h-px w-5 bg-[var(--ui-border)]" aria-hidden="true" />
            <nav aria-label={t.linksHeading} className="flex flex-col items-center gap-1">
              {main.map(iconLink)}
            </nav>
            <span className="my-1 h-px w-5 bg-[var(--ui-border)]" aria-hidden="true" />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRailMoreOpen((open) => !open)}
          aria-expanded={railMoreOpen}
          aria-controls="sidebar-rail-more"
          title={t.more}
          aria-label={t.more}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)] ${
            railMoreOpen ? 'bg-[var(--ui-bg-hover)] text-[var(--foreground)]' : 'text-[var(--ui-text-muted)]'
          }`}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={LINK_ICONS.more} />
          </svg>
        </button>
        <span className="my-1 h-px w-5 shrink-0 bg-[var(--ui-border)]" aria-hidden="true" />
        <Link
          href={changelogHref}
          title={`${t.changelog} · ${latestUpdate}`}
          aria-label={t.changelog}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={LINK_ICONS.changelog} />
          </svg>
        </Link>
        <FeedbackLink
          title={strings.shell.feedback}
          aria-label={strings.shell.feedback}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={LINK_ICONS.feedback} />
          </svg>
        </FeedbackLink>
      </div>
    );
  }

  const secondary = [
    { key: 'about', href: `/${locale}/about` },
    { key: 'privacy', href: `/${locale}/privacy` },
    { key: 'terms', href: `/${locale}/terms` },
  ] as const;

  const linkList = (links: readonly ((typeof tools)[number] | (typeof main)[number])[]) => (
    <ul>
      {links.map(({ key, href }) => (
        <li key={key}>
          <Link href={href} className="inline-block py-1 text-[var(--ui-text-muted)] hover:text-[var(--foreground)] hover:underline">
            {t[key]}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="border-t border-[var(--ui-border)] px-3 py-3 text-xs">
      <FoldableLinks id="sidebar-tools-list" heading={t.toolsHeading} open={toolsOpen} onToggle={toggleTools}>
        {linkList(tools)}
      </FoldableLinks>
      <FoldableLinks id="sidebar-learn-list" heading={t.linksHeading} open={linksOpen} onToggle={toggleLinks} className="mt-3">
        {linkList(main)}
      </FoldableLinks>
      <Link
        href={changelogHref}
        className="mt-3 flex items-center gap-2 rounded-md border border-[var(--ui-border)] px-2 py-1.5 text-[var(--ui-text-muted)] transition-colors hover:border-[var(--printmd-link-color,#2563eb)] hover:text-[var(--foreground)]"
      >
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={LINK_ICONS.changelog} />
        </svg>
        <span className="whitespace-nowrap font-medium">{t.changelog}</span>
        <time dateTime={LATEST_CHANGELOG_DATE} className="ml-auto text-[11px] tabular-nums">{latestUpdate}</time>
      </Link>
      <FeedbackLink title={strings.shell.feedbackHint} className="mt-1.5 flex items-center gap-2 rounded-md border border-[var(--ui-border)] px-2 py-1.5 text-[var(--ui-text-muted)] transition-colors hover:border-[var(--printmd-link-color,#2563eb)] hover:text-[var(--foreground)]">
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={LINK_ICONS.feedback} />
        </svg>
        <span className="whitespace-nowrap font-medium">{strings.shell.feedback}</span>
      </FeedbackLink>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--ui-text-muted)]">
        {secondary.map(({ key, href }, i) => (
          <span key={key} className="flex gap-2">
            {i > 0 && <span aria-hidden="true">·</span>}
            <Link href={href} className="inline-block py-1 hover:text-[var(--foreground)] hover:underline">
              {t[key]}
            </Link>
          </span>
        ))}
      </p>
      <LanguageSwitcher className="mt-1 text-[11px] text-[var(--ui-text-muted)] hover:text-[var(--foreground)]" />
    </div>
  );
}

/** Collapsible sidebar section */
function SidebarSection({
  title,
  icon,
  defaultOpen = true,
  actions,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="flex flex-col">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(!open); } }}
        className="flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--ui-text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--ui-bg-hover)] cursor-pointer select-none"
      >
        <svg
          className={`h-3 w-3 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        <span className="flex items-center gap-1.5">
          {icon}
          {title}
        </span>
        {actions && (
          <span className="ml-auto flex items-center" onClick={(e) => e.stopPropagation()}>
            {actions}
          </span>
        )}
      </div>
      {open && <div className="pb-1">{children}</div>}
    </div>
  );
}

export function DocumentSidebar() {
  const isSidebarOpen = useUIStore((s) => s.isSidebarOpen);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const isSearchOpen = useSearchStore((s) => s.isOpen);

  const folders = useDocumentsStore((s) => s.folders);
  const documents = useDocumentsStore((s) => s.documents);
  const createFolder = useDocumentsStore((s) => s.createFolder);

  const tabsList = useTabsStore((s) => s.tabs);
  const addTab = useTabsStore((s) => s.addTab);
  const setActiveTab = useTabsStore((s) => s.setActiveTab);
  const removeTab = useTabsStore((s) => s.removeTab);
  const activeTab = useTabsStore((s) => s.getActiveTab());
  // A comparison waiting for a side: clicking a document puts it there.
  const pickingCompare = activeTab?.compare && isPickingSide(activeTab.compare) ? activeTab : null;
  const pickingAnchor = pickingCompare?.compare ? (pickingCompare.compare.left ?? pickingCompare.compare.right) : null;
  const currentDocumentId = pickingCompare
    ? pickingAnchor && sourceDocumentId(pickingAnchor)
    : (activeTab?.documentId ?? null);

  const [selectedFolderId, setSelectedFolderId] = useState('root');
  const text = useAppStrings();
  const historyText = useHistoryStrings();
  const [isCreatingRootFolder, setIsCreatingRootFolder] = useState(false);

  const openDocument = useCallback(
    (doc: Document) => {
      // Check if this document is already open in a tab
      const existingTab = tabsList.find((t) => t.documentId === doc.id);
      if (existingTab) {
        setActiveTab(existingTab.id);
        return;
      }
      addTab({ documentId: doc.id, content: doc.content, title: doc.name });
      toast.success(text.toast.documentLoaded);
    },
    [tabsList, setActiveTab, addTab, text],
  );

  /** Put the document on the waiting side of the comparison; false when none is waiting. */
  const pickingCompareId = pickingCompare?.id ?? null;
  const pickForCompare = useCallback(
    (doc: Document) => {
      if (!pickingCompareId) return false;
      if (!fillCompareSide(pickingCompareId, currentSource(doc.id))) toast.info(historyText.compare.alreadyPicked);
      return true;
    },
    [pickingCompareId, historyText],
  );

  const handleDocumentSelect = useCallback(
    (doc: Document) => {
      if (!pickForCompare(doc)) openDocument(doc);
    },
    [pickForCompare, openDocument],
  );

  // The history panel follows the active tab, so the document opens first.
  const handleShowHistory = useCallback(
    (doc: Document) => {
      openDocument(doc);
      useUIStore.getState().openHistoryPanel();
    },
    [openDocument],
  );

  const handleCompareDocument = useCallback(
    (doc: Document) => {
      if (!pickForCompare(doc)) openCompare(currentSource(doc.id), null);
    },
    [pickForCompare],
  );

  const handleCreateFolder = useCallback(
    (name: string, parentId: string | null) => {
      createFolder(name, parentId);
      toast.success(text.toast.folderCreated);
    },
    [createFolder, text],
  );

  const deleteFolder = useDocumentsStore((s) => s.deleteFolder);
  const renameDocument = useDocumentsStore((s) => s.renameDocument);
  const renameFolder = useDocumentsStore((s) => s.renameFolder);
  const moveDocument = useDocumentsStore((s) => s.moveDocument);
  const moveFolder = useDocumentsStore((s) => s.moveFolder);
  const reorderDocument = useDocumentsStore((s) => s.reorderDocument);
  const reorderFolder = useDocumentsStore((s) => s.reorderFolder);

  const dirtyDocumentIds = useMemo(
    () => new Set(tabsList.flatMap((t) => (t.isDirty && t.documentId ? [t.documentId] : []))),
    [tabsList],
  );

  const handleDeleteDocument = useCallback(
    async (id: string) => {
      const doc = documents.find((d) => d.id === id);
      if (!doc) return;
      // Its versions go with it, so the question says how many.
      const versionCount = await versionCountForDelete(id);
      const question = format(text.sidebar.confirmDeleteDocument, { name: doc.name });
      const withVersions = versionCount > 0
        ? `${question}\n${format(historyText.history.deleteWithVersions, { count: String(versionCount) })}`
        : question;
      if (!window.confirm(withVersions)) return;
      void deleteDocumentWithHistory(id);
      // Close any tabs that have this document open
      const tabWithDoc = tabsList.find((t) => t.documentId === id);
      if (tabWithDoc) {
        removeTab(tabWithDoc.id);
      }
      toast.success(text.toast.documentDeleted);
    },
    [documents, tabsList, removeTab, text, historyText],
  );

  const handleDeleteFolder = useCallback(
    (id: string) => {
      const folder = folders.find((f) => f.id === id);
      if (!folder) return;
      if (!window.confirm(format(text.sidebar.confirmDeleteFolder, { name: folder.name }))) return;
      const success = deleteFolder(id);
      if (!success) {
        toast.error(text.toast.folderNotEmpty);
      } else {
        toast.success(text.toast.folderDeleted);
      }
    },
    [folders, deleteFolder, text],
  );

  const handleRenameDocument = useCallback(
    (id: string, newName: string) => {
      renameDocument(id, newName);
      // Sync tab title if this document is open
      const tab = tabsList.find((t) => t.documentId === id);
      if (tab) {
        useTabsStore.getState().updateTabTitle(tab.id, newName);
      }
      toast.success(text.toast.documentRenamed);
    },
    [renameDocument, tabsList, text],
  );

  const handleRenameFolder = useCallback(
    (id: string, newName: string) => {
      renameFolder(id, newName);
      toast.success(text.toast.folderRenamed);
    },
    [renameFolder, text],
  );

  const handleMoveDocument = useCallback(
    (id: string, newFolderId: string) => {
      const doc = documents.find((d) => d.id === id);
      if (!doc || doc.folderId === newFolderId) return;
      moveDocument(id, newFolderId);
      toast.success(text.toast.documentMoved);
    },
    [documents, moveDocument, text],
  );

  const handleMoveFolder = useCallback(
    (id: string, newParentId: string | null) => {
      const success = moveFolder(id, newParentId);
      if (!success) {
        toast.error(text.toast.cannotMoveThere);
      } else {
        toast.success(text.toast.folderMoved);
      }
    },
    [moveFolder, text],
  );

  const handleReorderFolder = useCallback(
    (id: string, targetId: string, position: DropPosition) => {
      if (!reorderFolder(id, targetId, position)) {
        toast.error(text.toast.cannotMoveThere);
      }
    },
    [reorderFolder, text],
  );

  const isEmpty = documents.length === 0 && folders.length === 0;

  // Collapsed: narrow rail. It takes up its own width so the button never
  // overlaps the editor toolbar next to it.
  if (!isSidebarOpen) {
    return (
      <div className="hidden md:flex h-full w-9 shrink-0 flex-col items-center border-r border-[var(--ui-border)] bg-[var(--background)] pt-1">
        <button
          onClick={toggleSidebar}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded hover:bg-[var(--ui-bg-hover)]"
          title={text.sidebar.open}
          aria-label={text.sidebar.open}
        >
          <HamburgerIcon className="h-4 w-4 text-[var(--ui-text-muted)]" />
        </button>
        <button
          onClick={() => useSearchStore.getState().openSearch()}
          className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
          title={`${text.search.open} (⌘F)`}
          aria-label={text.search.open}
        >
          <SearchIcon className="h-4 w-4" />
        </button>
        <SiteLinks collapsed />
      </div>
    );
  }

  // Expanded: full sidebar
  return (
    <aside className="hidden md:flex h-full w-60 shrink-0 flex-col border-r border-[var(--ui-border)] bg-[var(--background)]">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-[var(--ui-border)] px-3 py-2">
        <button
          onClick={toggleSidebar}
          className="rounded p-1 hover:bg-[var(--ui-bg-hover)] text-[var(--ui-text-muted)] hover:text-[var(--foreground)]"
          title={text.sidebar.close}
          aria-label={text.sidebar.close}
        >
          <HamburgerIcon className="h-4 w-4" />
        </button>
        <span className="text-sm font-medium">{isSearchOpen ? text.search.title : text.sidebar.menu}</span>
        <button
          onClick={() => {
            const search = useSearchStore.getState();
            if (search.isOpen) search.closeSearch();
            else search.openSearch();
          }}
          className={`ml-auto rounded p-1 hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)] ${
            isSearchOpen ? 'bg-[var(--ui-bg-hover)] text-[var(--foreground)]' : 'text-[var(--ui-text-muted)]'
          }`}
          title={isSearchOpen ? text.search.close : `${text.search.open} (⌘F)`}
          aria-label={isSearchOpen ? text.search.close : text.search.open}
          aria-pressed={isSearchOpen}
        >
          {isSearchOpen ? (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <SearchIcon className="h-4 w-4" />
          )}
        </button>
      </div>

      {isSearchOpen && <SearchPanel />}

      {/* Scrollable sections */}
      <div className={isSearchOpen ? 'hidden' : 'flex-1 overflow-y-auto'}>
        {/* Documents section */}
        <SidebarSection
          title={text.sidebar.documents}
          icon={
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          }
          actions={
            <>
              <button
                onClick={() => startCompare()}
                className="flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--ui-bg-hover)] text-[var(--ui-text-muted)] hover:text-[var(--foreground)]"
                title={historyText.compare.open}
                aria-label={historyText.compare.open}
              >
                <CompareIcon className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setIsCreatingRootFolder(true)}
                className="flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--ui-bg-hover)] text-[var(--ui-text-muted)] hover:text-[var(--foreground)]"
                title={text.common.newFolder}
                aria-label={text.common.newFolder}
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>
            </>
          }
        >
          {/* Root-level new folder input */}
          {isCreatingRootFolder && (
            <div className="flex items-center gap-1 px-3 py-1.5">
              <svg className="w-4 h-4 text-yellow-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
              </svg>
              <input
                autoFocus
                placeholder={text.common.folderName}
                className="flex-1 min-w-0 rounded border border-[var(--ui-border)] bg-transparent px-1 py-0 text-xs"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const value = (e.target as HTMLInputElement).value.trim();
                    if (value) {
                      handleCreateFolder(value, null);
                      setIsCreatingRootFolder(false);
                    }
                  }
                  if (e.key === 'Escape') setIsCreatingRootFolder(false);
                }}
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value) {
                    handleCreateFolder(value, null);
                  }
                  setIsCreatingRootFolder(false);
                }}
              />
            </div>
          )}

          {pickingCompareId && !isEmpty && (
            <div
              role="status"
              className="mx-2 mb-1 flex items-center gap-2 rounded-md border border-blue-500/40 bg-blue-500/10 px-2 py-1.5 text-xs"
            >
              <CompareIcon className="h-3.5 w-3.5 shrink-0 text-blue-500" />
              <span className="min-w-0 flex-1">{historyText.compare.sidebarPick}</span>
              <button
                onClick={() => closeCompare(pickingCompareId)}
                className="shrink-0 rounded px-1.5 py-0.5 text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
              >
                {historyText.compare.cancel}
              </button>
            </div>
          )}

          {isEmpty ? (
            <div className="px-3 py-6 text-center text-xs text-[var(--ui-text-muted)]">
              {text.common.noSavedDocuments}
            </div>
          ) : (
            <FolderTree
              folders={folders}
              documents={documents}
              selectedFolderId={selectedFolderId}
              onFolderSelect={setSelectedFolderId}
              onDocumentSelect={handleDocumentSelect}
              currentDocumentId={currentDocumentId}
              onDeleteDocument={handleDeleteDocument}
              onDeleteFolder={handleDeleteFolder}
              onRenameDocument={handleRenameDocument}
              onRenameFolder={handleRenameFolder}
              onMoveDocument={handleMoveDocument}
              onMoveFolder={handleMoveFolder}
              onCreateFolder={handleCreateFolder}
              onReorderDocument={reorderDocument}
              onReorderFolder={handleReorderFolder}
              dirtyDocumentIds={dirtyDocumentIds}
              onShowHistory={handleShowHistory}
              onCompareDocument={handleCompareDocument}
              picking={!!pickingCompareId}
              showDocuments
            />
          )}
        </SidebarSection>
      </div>

      {!isSearchOpen && <SiteLinks collapsed={false} />}
    </aside>
  );
}
