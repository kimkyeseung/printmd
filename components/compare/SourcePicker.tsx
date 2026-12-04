'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { tabDisplayTitle } from '@/lib/editor/tabTitle';
import { workingSource } from '@/lib/history/actions';
import { isHistoryAvailable } from '@/lib/history/db';
import { dayTimeLabel } from '@/lib/history/format';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import type { CompareSource } from '@/types/history';

interface SourcePickerProps {
  /** "Before" / "After" */
  label: string;
  source: CompareSource | null;
  onChange: (source: CompareSource | null) => void;
}

const selectClass =
  'min-w-0 max-w-[14rem] truncate rounded border border-[var(--ui-border)] bg-[var(--background)] px-2 py-1 text-xs hover:border-[var(--ui-border-hover)] focus:border-[var(--printmd-link-color,#2563eb)] focus:outline-none';

/**
 * Two menus for one side: which document (open tabs first, then saved
 * documents), then which state of it (as being edited, as saved, or a
 * version).
 */
export function SourcePicker({ label, source, onChange }: SourcePickerProps) {
  const strings = useHistoryStrings();
  const c = strings.compare;
  const untitled = useAppStrings().tabs.untitled;
  const locale = useParams()?.locale as string | undefined;
  const tabs = useTabsStore((s) => s.tabs);
  const documents = useDocumentsStore((s) => s.documents);

  const editableTabs = tabs.filter((t) => !t.compare);
  const sourceTab = source?.kind === 'working' ? tabs.find((t) => t.id === source.tabId) : undefined;
  const documentId =
    source?.kind === 'working' ? (sourceTab?.documentId ?? source.documentId ?? null) : (source?.documentId ?? null);
  const openTab = documentId ? editableTabs.find((t) => t.documentId === documentId) : undefined;
  const versions = useHistoryStore((s) => (documentId ? s.versions[documentId] : undefined));

  useEffect(() => {
    if (!documentId || versions || !isHistoryAvailable()) return;
    useHistoryStore.getState().loadVersions(documentId).catch(() => {});
  }, [documentId, versions]);

  const documentValue = documentId ? `doc:${documentId}` : source?.kind === 'working' ? `tab:${source.tabId}` : '';
  const stateValue =
    source?.kind === 'working' ? 'working' : source?.kind === 'document' ? 'saved' : source ? `v:${source.versionId}` : '';

  const pickDocument = (value: string) => {
    if (!value) return onChange(null);
    const [kind, id] = [value.slice(0, 3), value.slice(4)];
    if (kind === 'tab') return onChange(workingSource(id));
    const tab = editableTabs.find((t) => t.documentId === id);
    onChange(tab ? workingSource(tab.id) : { kind: 'document', documentId: id });
  };

  const pickState = (value: string) => {
    if (!documentId) return;
    if (value === 'working' && openTab) onChange(workingSource(openTab.id));
    else if (value === 'saved') onChange({ kind: 'document', documentId });
    else if (value.startsWith('v:')) onChange({ kind: 'version', documentId, versionId: value.slice(2) });
  };

  const openDocIds = new Set(editableTabs.flatMap((t) => (t.documentId ? [t.documentId] : [])));
  const closedDocuments = documents.filter((d) => !openDocIds.has(d.id));

  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="shrink-0 text-xs font-medium text-[var(--ui-text-muted)]">{label}</span>
      <select
        value={documentValue}
        onChange={(e) => pickDocument(e.target.value)}
        aria-label={label}
        className={selectClass}
      >
        <option value="">{c.choose}</option>
        {editableTabs.length > 0 && (
          <optgroup label={c.openTabs}>
            {editableTabs.map((t) => {
              const doc = t.documentId ? documents.find((d) => d.id === t.documentId) : undefined;
              return (
                <option key={t.id} value={doc ? `doc:${doc.id}` : `tab:${t.id}`}>
                  {doc?.name ?? tabDisplayTitle(t) ?? untitled}
                </option>
              );
            })}
          </optgroup>
        )}
        {closedDocuments.length > 0 && (
          <optgroup label={c.savedDocuments}>
            {closedDocuments.map((d) => (
              <option key={d.id} value={`doc:${d.id}`}>
                {d.name}
              </option>
            ))}
          </optgroup>
        )}
        {/* A document that's gone still shows what was picked. */}
        {documentId && !documents.some((d) => d.id === documentId) && (
          <option value={`doc:${documentId}`}>{c.missing}</option>
        )}
      </select>
      {documentId && (
        <select
          value={stateValue}
          onChange={(e) => pickState(e.target.value)}
          aria-label={`${label} · ${strings.history.title}`}
          className={selectClass}
        >
          {openTab && <option value="working">{c.working}</option>}
          <option value="saved">{c.saved}</option>
          {versions && versions.length > 0 && (
            <optgroup label={strings.history.title}>
              {versions.map((v) => (
                <option key={v.id} value={`v:${v.id}`}>
                  {[`v${v.seq}`, v.label, dayTimeLabel(v.createdAt, locale, strings.history)].filter(Boolean).join(' · ')}
                </option>
              ))}
            </optgroup>
          )}
          {source?.kind === 'version' && !versions?.some((v) => v.id === source.versionId) && (
            <option value={stateValue}>{versions ? c.missing : '…'}</option>
          )}
          {source?.kind === 'working' && !openTab && <option value="working">{c.working}</option>}
        </select>
      )}
    </span>
  );
}
