'use client';

import { useCallback, useRef, useEffect } from 'react';
import { useTabsStore, openNewDocumentTab } from '@/stores';
import type { Tab } from '@/types/editor';
import { useAppStrings, format } from '@/lib/i18n/appStrings';
import { tabDisplayTitle } from '@/lib/editor/tabTitle';
import { useCompareTitle } from '@/components/compare/useCompareTitle';

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function TabItem({
  tab,
  isActive,
  onSelect,
  onClose,
}: {
  tab: Tab;
  isActive: boolean;
  onSelect: () => void;
  onClose: () => void;
}) {
  const t = useAppStrings().tabs;
  const compareTitle = useCompareTitle(tab.compare);
  const title = compareTitle ?? tabDisplayTitle(tab) ?? t.untitled;

  const handleClose = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onClose();
    },
    [onClose],
  );

  const handleMiddleClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
        onClose();
      }
    },
    [onClose],
  );

  return (
    <div
      role="tab"
      aria-selected={isActive}
      tabIndex={isActive ? 0 : -1}
      onClick={onSelect}
      onMouseDown={handleMiddleClick}
      className={`group relative flex items-center gap-1.5 shrink-0 cursor-pointer select-none border-r border-[var(--ui-border)] px-3 py-1.5 text-xs transition-colors ${
        isActive
          ? 'bg-[var(--background)] text-[var(--foreground)]'
          : 'bg-[var(--ui-bg-secondary,var(--ui-bg-hover))] text-[var(--ui-text-muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]'
      }`}
    >
      {/* Unsaved-changes dot: a new draft with text, or a saved document with edits */}
      {tab.isDirty && (
        <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-label={t.unsaved} title={t.unsaved} />
      )}

      {/* A comparison tab is marked as such: its title names two documents. */}
      {tab.compare && (
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M12 3v18" />
        </svg>
      )}

      {/* Title */}
      <span className={`${tab.compare ? 'max-w-[220px]' : 'max-w-[120px]'} truncate`} title={title}>{title}</span>

      {/* Close button */}
      <button
        onClick={handleClose}
        className="ml-0.5 rounded p-0.5 opacity-0 group-hover:opacity-100 hover:bg-[var(--ui-bg-hover)] transition-opacity"
        aria-label={format(t.closeTab, { title })}
      >
        <CloseIcon className="h-3 w-3" />
      </button>

      {/* Active indicator */}
      {isActive && (
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--printmd-link-color,#2563eb)]" />
      )}
    </div>
  );
}

export function TabBar() {
  const tabs = useTabsStore((s) => s.tabs);
  const activeTabId = useTabsStore((s) => s.activeTabId);
  const setActiveTab = useTabsStore((s) => s.setActiveTab);
  const removeTab = useTabsStore((s) => s.removeTab);
  const scrollRef = useRef<HTMLDivElement>(null);
  const t = useAppStrings().tabs;

  // Scroll active tab into view
  useEffect(() => {
    if (!scrollRef.current || !activeTabId) return;
    const activeEl = scrollRef.current.querySelector('[aria-selected="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeTabId]);

  const handleClose = useCallback(
    (tab: Tab) => {
      if (tab.isDirty) {
        const confirmed = window.confirm(t.confirmCloseDirty);
        if (!confirmed) return;
      }
      removeTab(tab.id);
    },
    [removeTab, t.confirmCloseDirty],
  );

  const handleNewTab = useCallback(() => {
    openNewDocumentTab();
  }, []);

  return (
    <div className="hidden md:flex items-center border-b border-[var(--ui-border)] bg-[var(--ui-bg-secondary,var(--ui-bg-hover))] shrink-0">
      {/* Scrollable tab list + new tab button */}
      <div
        ref={scrollRef}
        className="flex flex-1 min-w-0 overflow-x-auto scrollbar-none"
      >
        {/* Only tabs may be children of a tablist, so the new-tab button sits outside it. */}
        <div role="tablist" aria-label={t.documents} className="flex">
          {tabs.map((tab) => (
            <TabItem
              key={tab.id}
              tab={tab}
              isActive={tab.id === activeTabId}
              onSelect={() => setActiveTab(tab.id)}
              onClose={() => handleClose(tab)}
            />
          ))}
        </div>

        {/* New tab button — right after the last tab */}
        <button
          onClick={handleNewTab}
          className="shrink-0 px-2 py-1.5 text-[var(--ui-text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--ui-bg-hover)] transition-colors"
          title={`${t.newTab} (⌥N / ⌘⌥N)`}
          aria-label={t.newTab}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>
    </div>
  );
}
