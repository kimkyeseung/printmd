'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { format, useAppStrings } from '@/lib/i18n/appStrings';
import { useHistoryStrings, type HistoryStrings } from '@/lib/i18n/historyStrings';
import {
  compareVersions,
  compareWithCurrent,
  compareWithParent,
  keepFirstVersion,
  renameVersion,
  requestCheckout,
  saveAsNewVersion,
  statsSinceHead,
  viewVersion,
} from '@/lib/history/actions';
import { isHistoryAvailable } from '@/lib/history/db';
import { dayKey, dayLabel, timeLabel } from '@/lib/history/format';
import { describeVersion, headLineage, type VersionDescription } from '@/lib/history/lineage';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import { useUIStore } from '@/stores/uiStore';
import type { DiffStats, SaveVersionPromptSetting, VersionMeta } from '@/types/history';
import { DiffStatsText } from './DiffStatsText';
import { toastCheckedOut, toastKeepFailed, toastKept } from './toasts';

const LABEL_MAX = 60;

interface HistoryPanelProps {
  onClose: () => void;
  /** For a tab that isn't a saved document yet: open the save dialog. */
  onSaveRequest: () => void;
}

/**
 * The versions kept of the active tab's document, newest first, with what
 * can be done from each. Sits where the style panel does.
 */
export function HistoryPanel({ onClose, onSaveRequest }: HistoryPanelProps) {
  const strings = useHistoryStrings();
  const h = strings.history;
  const saveLabel = useAppStrings().header.save;
  const activeTab = useTabsStore((s) => s.tabs.find((t) => t.id === s.activeTabId));
  const documentId = activeTab?.documentId ?? null;
  const doc = useDocumentsStore((s) => (documentId ? s.documents.find((d) => d.id === documentId) : undefined));
  const versions = useHistoryStore((s) => (documentId ? s.versions[documentId] : undefined));
  const headContent = useHistoryStore((s) => (documentId ? s.headContent[documentId] : undefined));
  const selecting = useHistoryStore((s) => s.selecting);
  const [loadFailed, setLoadFailed] = useState(false);
  const available = isHistoryAvailable();

  useEffect(() => {
    if (!documentId || !available) return;
    let live = true;
    const { loadVersions, ensureHeadContent } = useHistoryStore.getState();
    Promise.all([loadVersions(documentId), ensureHeadContent(documentId)]).then(
      () => live && setLoadFailed(false),
      (error) => {
        console.warn('Could not read the version history', error);
        if (live) setLoadFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [documentId, available, doc?.headVersionId]);

  let body: React.ReactNode;
  if (!available) body = <PanelMessage>{h.unavailable}</PanelMessage>;
  else if (!activeTab || activeTab.compare || !documentId || !doc) {
    body = (
      <PanelMessage>
        <p>{h.notADocument}</p>
        {activeTab && !activeTab.compare && (
          <button
            type="button"
            onClick={onSaveRequest}
            className="mt-3 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            {saveLabel}
          </button>
        )}
      </PanelMessage>
    );
  } else if (loadFailed) body = <PanelMessage>{h.loadFailed}</PanelMessage>;
  else if (!versions) body = <PanelMessage>{'…'}</PanelMessage>;
  else if (versions.length === 0) {
    body = (
      <PanelMessage>
        <p>{h.empty}</p>
        <button
          type="button"
          onClick={() => {
            keepFirstVersion(documentId).then(
              (version) => toastKept(strings, version.seq),
              (error) => toastKeepFailed(strings, error),
            );
          }}
          className="mt-3 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
        >
          {h.keepFirst}
        </button>
      </PanelMessage>
    );
  } else {
    body = (
      <VersionList
        tabId={activeTab.id}
        documentId={documentId}
        content={activeTab.content}
        headId={doc.headVersionId}
        headContent={headContent}
        versions={versions}
        selecting={selecting}
      />
    );
  }

  return (
    <section
      className="flex h-full w-full flex-col bg-[var(--background)]"
      aria-label={h.title}
      data-testid="history-panel"
    >
      <PanelHeader title={h.title} documentName={doc?.name} onClose={onClose} />
      {versions && versions.length > 1 && documentId && (
        <div className="flex items-center justify-between border-b border-[var(--ui-border)] px-3 py-2">
          <button
            type="button"
            aria-pressed={selecting}
            onClick={() => useHistoryStore.getState().setSelecting(!selecting)}
            className={`rounded border px-2.5 py-1 text-xs ${
              selecting
                ? 'border-[var(--printmd-link-color,#2563eb)] text-[var(--printmd-link-color,#2563eb)]'
                : 'border-[var(--ui-border)] hover:bg-[var(--ui-bg-hover)]'
            }`}
          >
            {h.pickTwo}
          </button>
          {selecting && <span className="text-xs text-[var(--ui-text-muted)]">{h.pickHint}</span>}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
      {selecting && versions && <SelectionBar versions={versions} />}
    </section>
  );
}

function PanelMessage({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-8 text-center text-sm text-[var(--ui-text-muted)]">{children}</div>;
}

function PanelHeader({ title, documentName, onClose }: { title: string; documentName?: string; onClose: () => void }) {
  const h = useHistoryStrings().history;
  const [showSettings, setShowSettings] = useState(false);
  const setting = useUIStore((s) => s.saveVersionPrompt);
  const setSetting = useUIStore((s) => s.setSaveVersionPrompt);
  const options: [SaveVersionPromptSetting, string][] = [
    ['ask', h.settingAsk],
    ['always', h.settingAlways],
    ['never', h.settingNever],
  ];

  return (
    <div className="relative flex h-[44px] shrink-0 items-center justify-between gap-2 border-b border-[var(--ui-border)] px-3">
      <h2 className="min-w-0 truncate text-sm font-medium">
        {title}
        {documentName && <span className="font-normal text-[var(--ui-text-muted)]"> · {documentName}</span>}
      </h2>
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          aria-expanded={showSettings}
          aria-label={h.settings}
          title={h.settings}
          className="rounded p-1.5 text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={h.close}
          title={h.close}
          className="rounded p-1.5 text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      {showSettings && (
        <fieldset className="absolute right-2 top-full z-20 mt-1 w-64 rounded-lg border border-[var(--ui-border)] bg-[var(--background)] p-3 text-sm shadow-lg">
          <legend className="sr-only">{h.settingTitle}</legend>
          <p aria-hidden="true" className="mb-2 text-xs font-semibold text-[var(--ui-text-muted)]">{h.settingTitle}</p>
          {options.map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-2 py-1">
              <input
                type="radio"
                name="save-version-prompt"
                value={value}
                checked={setting === value}
                onChange={() => setSetting(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

interface VersionListProps {
  tabId: string;
  documentId: string;
  content: string;
  headId: string | undefined;
  headContent: string | null | undefined;
  versions: VersionMeta[];
  selecting: boolean;
}

function VersionList({ tabId, documentId, content, headId, headContent, versions, selecting }: VersionListProps) {
  const strings = useHistoryStrings();
  const h = strings.history;
  const locale = useParams()?.locale as string | undefined;
  const listRef = useRef<HTMLDivElement>(null);
  const lineage = useMemo(() => headLineage(versions, headId), [versions, headId]);
  const head = versions.find((v) => v.id === headId);
  const unkept = headContent !== undefined && content !== headContent;

  const groups = useMemo(() => {
    const result: { key: number; label: string; versions: VersionMeta[] }[] = [];
    for (const version of versions) {
      const key = dayKey(version.createdAt);
      const last = result[result.length - 1];
      if (last && last.key === key) last.versions.push(version);
      else result.push({ key, label: dayLabel(version.createdAt, locale, h), versions: [version] });
    }
    return result;
  }, [versions, locale, h]);

  // ↑↓ move between versions.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const rows = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-version-row]') ?? [])];
    const index = rows.indexOf(document.activeElement as HTMLElement);
    if (index === -1) return;
    e.preventDefault();
    rows[Math.max(0, Math.min(rows.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
  };

  return (
    <div ref={listRef} onKeyDown={onKeyDown}>
      {unkept && (
        <WorkingStateRow tabId={tabId} documentId={documentId} content={content} head={head ?? null} />
      )}
      {groups.map((group) => (
        <div key={group.key} role="group" aria-label={group.label}>
          <div className="sticky top-0 z-10 bg-[var(--background)] px-3 pb-1 pt-3 text-xs font-semibold text-[var(--ui-text-muted)]">
            {group.label}
          </div>
          <ul>
            {group.versions.map((version) => (
              <VersionRow
                key={version.id}
                version={version}
                description={describeVersion(version, versions, lineage, headId)}
                selecting={selecting}
                strings={strings}
                locale={locale}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** "Current state · since v7 +5 −1": the changes not kept as a version yet. */
function WorkingStateRow({
  tabId,
  documentId,
  content,
  head,
}: {
  tabId: string;
  documentId: string;
  content: string;
  head: VersionMeta | null;
}) {
  const strings = useHistoryStrings();
  const h = strings.history;
  const [stats, setStats] = useState<DiffStats | null>(null);
  const [naming, setNaming] = useState(false);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);

  // Worked out a moment after typing stops, not on every keystroke.
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      void statsSinceHead(documentId, content).then((s) => live && setStats(s), () => {});
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [documentId, content]);

  const keep = async () => {
    if (busy) return;
    setBusy(true);
    const wasDirty = useTabsStore.getState().tabs.find((t) => t.id === tabId)?.isDirty ?? false;
    try {
      const result = await saveAsNewVersion(tabId, label);
      if (!('unchanged' in result)) toastKept(strings, result.seq, { saved: wasDirty });
      setNaming(false);
      setLabel('');
    } catch (error) {
      toastKeepFailed(strings, error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-b border-[var(--ui-border)] px-3 py-2.5" data-testid="working-state-row">
      <div className="flex items-center gap-2 text-sm">
        <Dot kind="working" />
        <span className="font-medium">{h.workingState}</span>
        {head && (
          <span className="text-xs text-[var(--ui-text-muted)]">
            · {format(h.sinceVersion, { seq: String(head.seq) })}
            {stats && <> <DiffStatsText stats={stats} /></>}
          </span>
        )}
      </div>
      <p className="ml-5 mt-0.5 text-xs text-[var(--ui-text-muted)]">{h.unversioned}</p>
      {naming ? (
        <div className="ml-5 mt-2 flex items-center gap-1.5">
          <input
            type="text"
            value={label}
            maxLength={LABEL_MAX}
            autoFocus
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void keep();
              } else if (e.key === 'Escape') {
                e.stopPropagation();
                setNaming(false);
              }
            }}
            placeholder={h.labelPlaceholder}
            aria-label={h.labelPlaceholder}
            className="min-w-0 flex-1 rounded border border-[var(--ui-border)] bg-transparent px-2 py-1 text-xs focus:border-[var(--printmd-link-color,#2563eb)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void keep()}
            disabled={busy}
            className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {h.keep}
          </button>
          <button
            type="button"
            onClick={() => setNaming(false)}
            className="rounded px-2 py-1 text-xs text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)]"
          >
            {h.cancel}
          </button>
        </div>
      ) : (
        <div className="ml-5 mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setNaming(true)}
            className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            {h.keep}
          </button>
          {head && (
            <button
              type="button"
              onClick={() => compareWithCurrent(documentId, head.id)}
              className="rounded border border-[var(--ui-border)] px-2.5 py-1 text-xs hover:bg-[var(--ui-bg-hover)]"
            >
              {format(h.compareWithHead, { seq: String(head.seq) })}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Dot({ kind }: { kind: 'head' | 'lineage' | 'off' | 'working' }) {
  const base = 'inline-block h-2.5 w-2.5 shrink-0 rounded-full';
  const styles = {
    head: 'bg-[var(--printmd-link-color,#2563eb)]',
    lineage: 'border-2 border-[var(--ui-text-muted)]',
    off: 'border-2 border-dashed border-[var(--ui-text-muted)] opacity-70',
    working: 'border-2 border-dashed border-[var(--printmd-link-color,#2563eb)]',
  };
  return <span className={`${base} ${styles[kind]}`} aria-hidden="true" />;
}

function VersionRow({
  version,
  description,
  selecting,
  strings,
  locale,
}: {
  version: VersionMeta;
  description: VersionDescription;
  selecting: boolean;
  strings: HistoryStrings;
  locale: string | undefined;
}) {
  const h = strings.history;
  const viewed = useHistoryStore((s) => s.viewing?.versionId === version.id);
  const selected = useHistoryStore((s) => s.selection.includes(version.id));
  const [renaming, setRenaming] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { isHead, offLineage, continuesFrom } = description;

  const view = () => {
    viewVersion(version.documentId, version.id).catch((error) => {
      console.warn('Could not read the version', error);
    });
  };

  const checkout = () => {
    requestCheckout(version.documentId, version.id).then(
      (result) => {
        if (result) toastCheckedOut(strings, result);
      },
      (error) => toastKeepFailed(strings, error),
    );
  };

  const name = version.label ?? (version.reason === 'first-save' ? h.firstSave : '');

  const menuItems: [string, () => void][] = [
    [h.view, view],
    ...(isHead ? [] : [[h.checkout, checkout] as [string, () => void]]),
    [h.compareNow, () => compareWithCurrent(version.documentId, version.id)],
    ...(version.parentId ? [[h.compareParent, () => compareWithParent(version)] as [string, () => void]] : []),
    [h.rename, () => setRenaming(true)],
  ];

  return (
    <li
      className={`group relative flex items-start gap-2 px-3 py-2 ${viewed ? 'bg-[var(--ui-bg-hover)]' : 'hover:bg-[var(--ui-bg-hover)]'}`}
      data-testid="version-row"
    >
      {selecting && (
        <input
          type="checkbox"
          checked={selected}
          onChange={() => useHistoryStore.getState().toggleSelected(version.id)}
          aria-label={`v${version.seq}`}
          className="mt-1"
        />
      )}
      <button
        type="button"
        data-version-row
        onClick={selecting ? () => useHistoryStore.getState().toggleSelected(version.id) : view}
        onKeyDown={(e) => {
          if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') {
            e.preventDefault();
            setMenuOpen(true);
          }
        }}
        aria-current={viewed ? 'true' : undefined}
        className={`flex min-w-0 flex-1 flex-col items-start text-left ${offLineage ? 'opacity-70' : ''}`}
      >
        <span className="flex w-full min-w-0 items-center gap-2 text-sm">
          <span className="mt-0.5 flex">
            <Dot kind={isHead ? 'head' : offLineage ? 'off' : 'lineage'} />
          </span>
          <span className="font-medium tabular-nums">v{version.seq}</span>
          <span className="text-xs tabular-nums text-[var(--ui-text-muted)]">{timeLabel(version.createdAt, locale)}</span>
          {!renaming && name && <span className="min-w-0 truncate">{name}</span>}
          {version.reason === 'before-checkout' && (
            <span className="shrink-0 rounded bg-[var(--ui-bg-hover)] px-1.5 text-[10px] text-[var(--ui-text-muted)]">
              {h.beforeCheckout}
            </span>
          )}
          <span className="ml-auto shrink-0 text-[10px]">
            {isHead && (
              <span className="rounded-full bg-[var(--printmd-link-color,#2563eb)] px-1.5 py-0.5 font-medium text-white">
                {h.head}
              </span>
            )}
            {offLineage && <span className="text-[var(--ui-text-muted)]">{h.otherBranch}</span>}
          </span>
        </span>
        {(version.stats || continuesFrom !== null) && (
          <span className="ml-[18px] mt-0.5 text-xs text-[var(--ui-text-muted)]">
            {version.stats && <DiffStatsText stats={version.stats} />}
            {version.stats && continuesFrom !== null && ' · '}
            {continuesFrom !== null && format(h.continuesFrom, { seq: String(continuesFrom) })}
          </span>
        )}
      </button>
      {renaming && (
        <RenameField
          version={version}
          placeholder={h.renamePlaceholder}
          onDone={() => setRenaming(false)}
        />
      )}
      {!selecting && !renaming && (
        <RowMenu
          label={h.moreActions}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          items={menuItems}
        />
      )}
    </li>
  );
}

function RenameField({ version, placeholder, onDone }: { version: VersionMeta; placeholder: string; onDone: () => void }) {
  const [value, setValue] = useState(version.label ?? '');
  const save = () => {
    void renameVersion(version.documentId, version.id, value).catch((error) => {
      console.warn('Could not name the version', error);
    });
    onDone();
  };
  return (
    <input
      type="text"
      value={value}
      maxLength={LABEL_MAX}
      autoFocus
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          save();
        } else if (e.key === 'Escape') {
          e.stopPropagation();
          onDone();
        }
      }}
      placeholder={placeholder}
      aria-label={placeholder}
      className="absolute inset-x-12 top-1.5 rounded border border-[var(--printmd-link-color,#2563eb)] bg-[var(--background)] px-2 py-1 text-sm focus:outline-none"
    />
  );
}

function RowMenu({
  label,
  open,
  onOpenChange,
  items,
}: {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: [string, () => void][];
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onOpenChange(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, onOpenChange]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`rounded p-1 text-[var(--ui-text-muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)] ${
          open ? '' : 'opacity-60 group-hover:opacity-100 focus:opacity-100'
        }`}
      >
        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="19" cy="12" r="1.6" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="dropdown-menu absolute right-0 top-full z-30 mt-1 w-48 rounded-lg border border-[var(--ui-border)] py-1 shadow-lg"
          onKeyDown={(e) => {
            const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
            const index = items.indexOf(document.activeElement as HTMLElement);
            if (e.key === 'Escape') {
              e.stopPropagation();
              onOpenChange(false);
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              e.stopPropagation();
              const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
              items[next]?.focus();
            }
          }}
        >
          {items.map(([text, action]) => (
            <button
              key={text}
              type="button"
              role="menuitem"
              onClick={() => {
                onOpenChange(false);
                action();
              }}
              className="w-full px-3 py-1.5 text-left text-sm hover:bg-[var(--ui-bg-hover)] focus:bg-[var(--ui-bg-hover)] focus:outline-none"
            >
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Shown while picking two versions: compare them once two are picked. */
function SelectionBar({ versions }: { versions: VersionMeta[] }) {
  const h = useHistoryStrings().history;
  const selection = useHistoryStore((s) => s.selection);
  const picked = selection
    .map((id) => versions.find((v) => v.id === id))
    .filter((v): v is VersionMeta => !!v);

  return (
    <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--ui-border)] px-3 py-2">
      <button
        type="button"
        onClick={() => useHistoryStore.getState().setSelecting(false)}
        className="rounded px-2.5 py-1 text-xs text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)]"
      >
        {h.cancel}
      </button>
      <button
        type="button"
        disabled={picked.length !== 2}
        onClick={() => {
          if (picked.length === 2) compareVersions(picked[0], picked[1]);
        }}
        className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {h.compareSelected}
      </button>
    </div>
  );
}

export default HistoryPanel;
