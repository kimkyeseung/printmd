'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { tabDisplayTitle } from '@/lib/editor/tabTitle';
import { fillCompareSide, workingSource } from '@/lib/history/actions';
import { isHistoryAvailable } from '@/lib/history/db';
import { dayTimeLabel } from '@/lib/history/format';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import { useUIStore } from '@/stores/uiStore';
import type { CompareSource, CompareTabState } from '@/types/history';
import { OutsideSources } from './OutsideSources';
import { useSourceName } from './useCompareTitle';

interface Choice {
  key: string;
  name: string;
  detail?: string;
  dirty?: boolean;
  icon: 'doc' | 'version';
  source: CompareSource;
}

/** With more documents than this to choose from, the list gets a search box. */
const SEARCH_FROM = 7;

/**
 * Shown in a comparison tab while a side is empty: what can go there, as a
 * list. One click fills the side and the comparison starts.
 */
export function ComparePicker({ tabId, compare }: { tabId: string; compare: CompareTabState }) {
  const strings = useHistoryStrings();
  const c = strings.compare;
  const appText = useAppStrings();
  const untitled = appText.tabs.untitled;
  const locale = useParams()?.locale as string | undefined;
  const tabs = useTabsStore((s) => s.tabs);
  const documents = useDocumentsStore((s) => s.documents);
  const folders = useDocumentsStore((s) => s.folders);
  const isSidebarOpen = useUIStore((s) => s.isSidebarOpen);
  const [query, setQuery] = useState('');

  // The side already chosen, if any: the rest of the list is what it's compared with.
  const anchor = compare.left ?? compare.right;
  const anchorLabel = compare.left ? c.before : c.after;
  const anchorName = useSourceName(anchor);
  const anchorTabId = anchor?.kind === 'working' ? anchor.tabId : null;
  const anchorDocId = !anchor
    ? null
    : anchor.kind === 'working'
      ? (tabs.find((t) => t.id === anchor.tabId)?.documentId ?? anchor.documentId ?? null)
      : anchor.documentId;
  const versions = useHistoryStore((s) => (anchorDocId ? s.versions[anchorDocId] : undefined));

  useEffect(() => {
    if (!anchorDocId || versions || !isHistoryAvailable()) return;
    useHistoryStore.getState().loadVersions(anchorDocId).catch(() => {});
  }, [anchorDocId, versions]);

  const editableTabs = tabs.filter((t) => !t.compare);

  // The same document as edited, as saved, and as each version kept.
  const sameDocument: Choice[] = [];
  if (anchor && anchorDocId) {
    const openTab = editableTabs.find((t) => t.documentId === anchorDocId);
    const saved = documents.some((d) => d.id === anchorDocId);
    // A tab without unsaved edits holds the saved text: then only one of the two is offered.
    const sameText = !!openTab && !openTab.isDirty;
    if (openTab && anchor.kind !== 'working' && !(sameText && anchor.kind === 'document')) {
      sameDocument.push({
        key: 'working',
        name: c.working,
        dirty: openTab.isDirty,
        icon: 'doc',
        source: workingSource(openTab.id),
      });
    }
    if (saved && anchor.kind !== 'document' && !sameText) {
      sameDocument.push({ key: 'saved', name: c.saved, icon: 'doc', source: { kind: 'document', documentId: anchorDocId } });
    }
    for (const v of versions ?? []) {
      if (anchor.kind === 'version' && anchor.versionId === v.id) continue;
      sameDocument.push({
        key: v.id,
        name: [`v${v.seq}`, v.label].filter(Boolean).join(' · '),
        detail: dayTimeLabel(v.createdAt, locale, strings.history),
        icon: 'version',
        source: { kind: 'version', documentId: anchorDocId, versionId: v.id },
      });
    }
  }

  const isAnchorDocument = (documentId: string | null) => !!anchorDocId && documentId === anchorDocId;
  const folderName = (folderId: string) => folders.find((f) => f.id === folderId)?.name;

  // Other open tabs, as they are being edited; an empty new tab has nothing to compare.
  const openChoices: Choice[] = editableTabs
    .filter((t) => t.id !== anchorTabId && !isAnchorDocument(t.documentId) && (t.documentId || t.content.trim()))
    .map((t) => {
      const doc = t.documentId ? documents.find((d) => d.id === t.documentId) : undefined;
      return {
        key: t.id,
        name: doc?.name ?? tabDisplayTitle(t) ?? untitled,
        detail: c.working,
        dirty: t.isDirty,
        icon: 'doc',
        source: workingSource(t.id),
      };
    });

  // Saved documents not open in a tab, most recently changed first.
  const openDocIds = new Set(editableTabs.flatMap((t) => (t.documentId ? [t.documentId] : [])));
  const savedChoices: Choice[] = documents
    .filter((d) => !openDocIds.has(d.id) && !isAnchorDocument(d.id))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((d) => ({
      key: d.id,
      name: d.name,
      detail: [folderName(d.folderId), dayTimeLabel(d.updatedAt, locale, strings.history)].filter(Boolean).join(' · '),
      icon: 'doc',
      source: { kind: 'document', documentId: d.id },
    }));

  const showSearch = openChoices.length + savedChoices.length >= SEARCH_FROM;
  const needle = showSearch ? query.trim().toLowerCase() : '';
  const matches = (choice: Choice) => !needle || choice.name.toLowerCase().includes(needle);
  const sections: { title: string; choices: Choice[] }[] = [
    { title: c.sameDocument, choices: needle ? [] : sameDocument },
    { title: c.openTabs, choices: openChoices.filter(matches) },
    { title: c.savedDocuments, choices: savedChoices.filter(matches) },
  ].filter((s) => s.choices.length > 0);
  // Nothing open or saved to choose from: only a file or pasted text is left.
  const nothingToPick = sections.length === 0 && !needle;

  const pick = (source: CompareSource) => fillCompareSide(tabId, source);
  const clearAnchor = () =>
    useTabsStore.getState().updateCompareTab(tabId, compare.left ? { left: null } : { right: null });

  return (
    <div className="mx-auto w-full max-w-xl px-6 py-10" data-testid="compare-picker">
      <h2 className="text-base font-semibold">{anchor ? c.pickOther : c.pickTwo}</h2>
      {anchor && (
        <div className="mt-3 flex min-w-0 items-center gap-2 text-sm">
          <span className="shrink-0 rounded bg-[var(--ui-bg-hover)] px-1.5 py-0.5 text-xs text-[var(--ui-text-muted)]">
            {anchorLabel}
          </span>
          <span className="min-w-0 truncate font-medium">{anchorName}</span>
          <button
            type="button"
            onClick={clearAnchor}
            className="shrink-0 rounded px-1.5 py-0.5 text-xs text-[var(--ui-text-muted)] underline-offset-2 hover:text-[var(--foreground)] hover:underline"
          >
            {c.changeAnchor}
          </button>
        </div>
      )}
      <p className="mt-2 text-sm text-[var(--ui-text-muted)]">
        {nothingToPick ? (
          c.noDocuments
        ) : (
          <>
            {anchor ? c.pickOtherHint : c.pickTwoHint}
            {/* The sidebar is there only on wide screens, and only when open. */}
            {isSidebarOpen && <span className="hidden md:inline"> {c.sidebarHint}</span>}
          </>
        )}
      </p>

      {showSearch && (
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks the first match.
            const first = sections[0]?.choices[0];
            if (e.key === 'Enter' && first && needle) pick(first.source);
          }}
          placeholder={c.search}
          aria-label={c.search}
          className="mt-5 w-full rounded-md border border-[var(--ui-border)] bg-[var(--background)] px-3 py-1.5 text-sm focus:border-[var(--printmd-link-color,#2563eb)] focus:outline-none"
        />
      )}

      {sections.length === 0 && needle ? (
        <p className="mt-8 text-center text-sm text-[var(--ui-text-muted)]">{c.noMatches}</p>
      ) : (
        sections.map((section) => (
          <section key={section.title} className="mt-6">
            <h3 className="mb-1 px-3 text-xs font-medium text-[var(--ui-text-muted)]">{section.title}</h3>
            <ul>
              {section.choices.map((choice) => (
                <li key={choice.key}>
                  <button
                    type="button"
                    onClick={() => pick(choice.source)}
                    className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] focus-visible:bg-[var(--ui-bg-hover)] focus-visible:outline-none"
                  >
                    <ChoiceIcon kind={choice.icon} />
                    <span className="min-w-0 flex-1 truncate">{choice.name}</span>
                    {choice.dirty && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-red-500"
                        aria-label={appText.sidebar.unsaved}
                        title={appText.sidebar.unsaved}
                      />
                    )}
                    {choice.detail && (
                      <span className="max-w-[45%] shrink-0 truncate text-xs text-[var(--ui-text-muted)]">{choice.detail}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <OutsideSources tabId={tabId} />
    </div>
  );
}

function ChoiceIcon({ kind }: { kind: Choice['icon'] }) {
  return kind === 'version' ? (
    <svg className="h-4 w-4 shrink-0 text-[var(--ui-text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3M3.05 11a9 9 0 11.5 4M3 4v4h4" />
    </svg>
  ) : (
    <svg className="h-4 w-4 shrink-0 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  );
}
