'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useTabsStore } from '@/stores/tabsStore';
import { useSearchStore } from '@/stores/searchStore';
import { useAppStrings, format } from '@/lib/i18n/appStrings';
import { compareSources, searchDocuments, type DocumentHits, type LineHit, type SearchSource } from '@/lib/search/engine';
import { collectSources } from '@/lib/search/sources';
import { openSearchResult } from '@/lib/search/openResult';

/** Wait this long after typing stops before searching. */
const QUERY_DEBOUNCE_MS = 150;

/** A row the keyboard can land on: a name match, or a line in a document. */
type Item =
  | { kind: 'name'; source: SearchSource }
  | { kind: 'line'; source: SearchSource; hit: LineHit };

const itemId = (index: number) => `search-result-${index}`;

export function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
    </svg>
  );
}

function DocIcon() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0 text-[var(--ui-text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}

/** A snippet with its matches marked. */
function Snippet({ hit }: { hit: LineHit }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  hit.highlights.forEach(([start, end], i) => {
    if (start > at) parts.push(hit.snippet.slice(at, start));
    parts.push(
      <mark key={i} className="rounded-sm bg-yellow-300/70 px-px text-inherit dark:bg-yellow-500/40">
        {hit.snippet.slice(start, end)}
      </mark>,
    );
    at = end;
  });
  if (at < hit.snippet.length) parts.push(hit.snippet.slice(at));
  return (
    <>
      {hit.clippedStart && '…'}
      {parts}
      {hit.clippedEnd && '…'}
    </>
  );
}

function ToggleButton({
  pressed,
  onClick,
  label,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`flex h-6 min-w-6 items-center justify-center rounded px-1 text-[11px] font-semibold ${
        pressed
          ? 'bg-blue-500/15 text-blue-600 ring-1 ring-blue-500/50 dark:text-blue-400'
          : 'text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Find in all documents, shown in place of the document tree. Focus stays in
 * the input: the arrow keys move through the results and Enter shows one, so
 * a user can walk the results without leaving the keyboard or the panel.
 */
export function SearchPanel() {
  const strings = useAppStrings();
  const t = strings.search;

  const query = useSearchStore((s) => s.query);
  const caseSensitive = useSearchStore((s) => s.caseSensitive);
  const wholeWord = useSearchStore((s) => s.wholeWord);
  const scope = useSearchStore((s) => s.scope);
  const focusRequest = useSearchStore((s) => s.focusRequest);
  const { setQuery, toggleCaseSensitive, toggleWholeWord, setScope, closeSearch } = useSearchStore.getState();

  const documents = useDocumentsStore((s) => s.documents);
  const folders = useDocumentsStore((s) => s.folders);
  const tabs = useTabsStore((s) => s.tabs);
  const activeTabId = useTabsStore((s) => s.activeTabId);

  const inputRef = useRef<HTMLInputElement>(null);

  // Focus and select the input each time the panel is asked to open.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [focusRequest]);

  const [searchedQuery, setSearchedQuery] = useState(query);
  useEffect(() => {
    // An emptied box clears the results at once; typing waits a moment.
    if (!query.trim()) {
      setSearchedQuery(query);
      return;
    }
    const timer = setTimeout(() => setSearchedQuery(query), QUERY_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const sources = useMemo(
    () => collectSources(documents, folders, tabs, activeTabId, scope),
    [documents, folders, tabs, activeTabId, scope],
  );
  const result = useMemo(
    () => searchDocuments(sources, searchedQuery, { caseSensitive, wholeWord }),
    [sources, searchedQuery, caseSensitive, wholeWord],
  );

  // Groups the user folded, the row the keyboard is on, and the order of the
  // documents all start over with each new search. The order is fixed then:
  // opening a result makes its document the active tab, and the list must not
  // reorder under the user while they walk through it.
  const searchKey = `${searchedQuery}\u0000${caseSensitive}\u0000${wholeWord}\u0000${scope}`;
  const freshState = () => ({
    key: searchKey,
    collapsed: new Set<string>(),
    active: -1,
    order: new Map([...sources].sort(compareSources).map((s, i) => [s.key, i])),
  });
  const [state, setState] = useState(freshState);
  const current = state.key === searchKey ? state : freshState();
  if (current !== state) setState(current);
  const { collapsed, active, order } = current;

  const sortedGroups = useMemo(() => {
    const rank = (d: DocumentHits) => order.get(d.source.key) ?? Number.MAX_SAFE_INTEGER;
    return [...result.documents].sort((a, b) => rank(a) - rank(b));
  }, [result, order]);
  const nameMatches = useMemo(() => sortedGroups.filter((d) => d.nameMatch), [sortedGroups]);
  const contentGroups = useMemo(() => sortedGroups.filter((d) => d.matchCount > 0), [sortedGroups]);

  const items = useMemo(() => {
    const list: Item[] = nameMatches.map((d) => ({ kind: 'name', source: d.source }));
    for (const group of contentGroups) {
      if (collapsed.has(group.source.key)) continue;
      for (const hit of group.lines) list.push({ kind: 'line', source: group.source, hit });
    }
    return list;
  }, [nameMatches, contentGroups, collapsed]);

  const activeIndex = active < items.length ? active : -1;
  const setActive = (index: number) => setState((s) => ({ ...s, active: index }));

  useEffect(() => {
    if (activeIndex < 0) return;
    document.getElementById(itemId(activeIndex))?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const openItem = (index: number, focusEditor: boolean) => {
    const item = items[index];
    if (!item) return;
    setActive(index);
    if (item.kind === 'name') {
      openSearchResult(item.source, null, focusEditor);
    } else {
      const { line, column, length } = item.hit;
      openSearchResult(item.source, { line, column, length }, focusEditor);
    }
  };

  const step = (delta: number, open: boolean) => {
    if (items.length === 0) return;
    const next = activeIndex < 0 ? (delta > 0 ? 0 : items.length - 1) : (activeIndex + delta + items.length) % items.length;
    if (open) openItem(next, false);
    else setActive(next);
  };

  // F3 / Shift+F3 walk the results from anywhere while the panel is open.
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'F3') return;
      e.preventDefault();
      stepRef.current(e.shiftKey ? -1 : 1, true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        step(1, false);
        break;
      case 'ArrowUp':
        e.preventDefault();
        step(-1, false);
        break;
      case 'Enter':
        e.preventDefault();
        openItem(activeIndex < 0 ? 0 : activeIndex, e.metaKey || e.ctrlKey);
        break;
      case 'Escape':
        // Handled here, not by the page's Escape (which closes other panels).
        e.preventDefault();
        e.stopPropagation();
        if (query) setQuery('');
        else closeSearch();
        break;
    }
  };

  const toggleGroup = (key: string) =>
    setState((s) => {
      const next = new Set(s.collapsed);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return { ...s, collapsed: next, active: -1 };
    });

  const displayName = (source: SearchSource) => source.name ?? strings.tabs.untitled;

  // Index of each item, to give rows their ids while rendering the groups.
  let index = 0;
  const hasQuery = searchedQuery.trim().length > 0;

  const renderGroup = (group: DocumentHits) => {
    const { source } = group;
    const isCollapsed = collapsed.has(source.key);
    const headingId = `search-group-${source.key}`;
    return (
      <div key={source.key} role="group" aria-labelledby={headingId} className="mb-1">
        <button
          type="button"
          id={headingId}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleGroup(source.key)}
          aria-expanded={!isCollapsed}
          className="flex w-full items-center gap-1.5 px-2 py-1 text-left text-xs hover:bg-[var(--ui-bg-hover)]"
        >
          <svg
            className={`h-3 w-3 shrink-0 text-[var(--ui-text-muted)] transition-transform ${isCollapsed ? '' : 'rotate-90'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <DocIcon />
          <span className="min-w-0 flex-1 truncate">
            <span className={source.isActive ? 'font-semibold' : 'font-medium'}>{displayName(source)}</span>
            {(source.folderPath || (!source.documentId && source.tabId)) && (
              <span className="ml-1.5 text-[11px] text-[var(--ui-text-muted)]">
                {source.folderPath || t.openTab}
              </span>
            )}
          </span>
          {source.isDirty && (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--foreground)] opacity-60" title={t.unsaved} aria-label={t.unsaved} />
          )}
          <span className="shrink-0 rounded-full bg-[var(--ui-bg-hover)] px-1.5 text-[10px] tabular-nums text-[var(--ui-text-muted)]">
            {group.matchCount}
          </span>
        </button>
        {!isCollapsed && (
          <>
            {group.lines.map((hit) => {
              const i = index++;
              return (
                <div
                  key={hit.line}
                  id={itemId(i)}
                  role="option"
                  aria-selected={i === activeIndex}
                  aria-label={`${displayName(source)}, ${format(t.line, { line: String(hit.line + 1) })}: ${hit.snippet}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => openItem(i, false)}
                  onDoubleClick={() => openItem(i, true)}
                  className={`flex cursor-pointer gap-2 py-0.5 pl-8 pr-2 text-xs ${
                    i === activeIndex ? 'bg-blue-500/15' : 'hover:bg-[var(--ui-bg-hover)]'
                  }`}
                >
                  <span className="w-6 shrink-0 pt-px text-right text-[10px] tabular-nums text-[var(--ui-text-muted)]">
                    {hit.line + 1}
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-[11px] leading-4">
                    <Snippet hit={hit} />
                  </span>
                </div>
              );
            })}
            {group.hiddenLines > 0 && (
              <div className="py-0.5 pl-16 pr-2 text-[11px] text-[var(--ui-text-muted)]">
                {format(t.moreInDocument, { count: String(group.hiddenLines) })}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Query and options */}
      <div className="space-y-1.5 border-b border-[var(--ui-border)] px-2 py-2">
        <div className="flex items-center gap-1 rounded border border-[var(--ui-border)] bg-[var(--background)] px-1.5 focus-within:ring-2 focus-within:ring-blue-500/40">
          <SearchIcon className="h-3.5 w-3.5 shrink-0 text-[var(--ui-text-muted)]" />
          <input
            ref={inputRef}
            type="search"
            data-find-input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={scope === 'all' ? t.placeholder : t.placeholderCurrent}
            aria-label={scope === 'all' ? t.placeholder : t.placeholderCurrent}
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls="search-results"
            aria-activedescendant={activeIndex >= 0 ? itemId(activeIndex) : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent py-1 text-xs outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          <ToggleButton pressed={caseSensitive} onClick={toggleCaseSensitive} label={t.matchCase}>
            Aa
          </ToggleButton>
          <ToggleButton pressed={wholeWord} onClick={toggleWholeWord} label={t.wholeWord}>
            <span className="underline decoration-1 underline-offset-2">ab</span>
          </ToggleButton>
        </div>
        <div role="radiogroup" aria-label={t.scope} className="flex gap-1 text-[11px]">
          {(['all', 'current'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scope === value}
              onClick={() => setScope(value)}
              className={`rounded px-2 py-0.5 ${
                scope === value
                  ? 'bg-[var(--ui-bg-hover)] font-medium text-[var(--foreground)]'
                  : 'text-[var(--ui-text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              {value === 'all' ? t.scopeAll : t.scopeCurrent}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        {hasQuery && (
          <div role="status" className="px-3 py-1 text-[11px] text-[var(--ui-text-muted)]">
            {result.documents.length === 0
              ? t.noResults
              : format(contentGroups.length === 1 ? t.summaryOne : t.summary, {
                  count: String(result.totalMatches),
                  docs: String(contentGroups.length),
                })}
            {result.truncated && <p className="mt-0.5">{t.tooMany}</p>}
          </div>
        )}
        <div id="search-results" role="listbox" aria-label={t.title}>
          {nameMatches.length > 0 && (
            <div role="group" aria-label={t.nameMatches} className="mb-1">
              <div className="px-3 pb-0.5 pt-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ui-text-muted)]">
                {t.nameMatches}
              </div>
              {nameMatches.map((group) => {
                const i = index++;
                return (
                  <div
                    key={group.source.key}
                    id={itemId(i)}
                    role="option"
                    aria-selected={i === activeIndex}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => openItem(i, false)}
                    onDoubleClick={() => openItem(i, true)}
                    className={`flex cursor-pointer items-center gap-1.5 py-1 pl-4 pr-2 text-xs ${
                      i === activeIndex ? 'bg-blue-500/15' : 'hover:bg-[var(--ui-bg-hover)]'
                    }`}
                  >
                    <DocIcon />
                    <span className="min-w-0 flex-1 truncate">{displayName(group.source)}</span>
                    {group.source.folderPath && (
                      <span className="max-w-[45%] shrink-0 truncate text-[11px] text-[var(--ui-text-muted)]">
                        {group.source.folderPath}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {contentGroups.map((group) => (
            <Fragment key={group.source.key}>{renderGroup(group)}</Fragment>
          ))}
        </div>
      </div>

      <p className="border-t border-[var(--ui-border)] px-3 py-1.5 text-[10px] leading-snug text-[var(--ui-text-muted)]">
        {t.hint}
      </p>
    </div>
  );
}
