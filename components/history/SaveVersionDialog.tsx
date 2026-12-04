'use client';

import { useEffect, useId, useState } from 'react';
import { format } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { saveAsNewVersion, statsSinceHead } from '@/lib/history/actions';
import { useHistoryStore, type VersionDialog } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import type { DiffStats } from '@/types/history';
import { DiffStatsText } from './DiffStatsText';
import { toastKeepFailed, toastKept, toastUnchanged } from './toasts';

/**
 * "Save as new version…": saves the tab and keeps it as a version with the
 * name typed here. Unlike the prompt after saving, this was asked for, so the
 * name field takes focus.
 */
export function SaveVersionDialog() {
  const dialog = useHistoryStore((s) => s.versionDialog);
  if (!dialog) return null;
  return <DialogBody key={dialog.tabId} dialog={dialog} />;
}

function DialogBody({ dialog }: { dialog: VersionDialog }) {
  const strings = useHistoryStrings();
  const h = strings.history;
  const [label, setLabel] = useState('');
  const [stats, setStats] = useState<DiffStats | null>(null);
  const [busy, setBusy] = useState(false);
  const titleId = useId();

  useEffect(() => {
    let live = true;
    const tab = useTabsStore.getState().tabs.find((t) => t.id === dialog.tabId);
    if (tab) {
      void statsSinceHead(dialog.documentId, tab.content).then((s) => {
        if (live) setStats(s);
      }, () => {});
    }
    return () => {
      live = false;
    };
  }, [dialog]);

  const close = () => useHistoryStore.getState().setVersionDialog(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    const wasDirty = useTabsStore.getState().tabs.find((t) => t.id === dialog.tabId)?.isDirty ?? false;
    try {
      const result = await saveAsNewVersion(dialog.tabId, label);
      close();
      if ('unchanged' in result) toastUnchanged(strings, result.headSeq);
      else toastKept(strings, result.seq, { saved: wasDirty });
    } catch (error) {
      setBusy(false);
      toastKeepFailed(strings, error);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/20" onClick={close} aria-hidden="true" />
      <div
        className="fixed left-1/2 top-1/2 z-50 w-[90%] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--ui-border)] bg-[var(--background)] p-4 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={titleId} className="font-medium">{h.saveAsVersionTitle}</h2>
          <span className="shrink-0 text-xs text-[var(--ui-text-muted)]">
            {dialog.baseSeq === null ? (
              h.noVersionsYet
            ) : (
              <>
                {format(h.sinceVersion, { seq: String(dialog.baseSeq) })}
                {stats && <> <DiffStatsText stats={stats} /></>}
              </>
            )}
          </span>
        </div>
        <input
          type="text"
          value={label}
          maxLength={60}
          autoFocus
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void confirm();
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              close();
            }
          }}
          placeholder={h.labelPlaceholder}
          aria-label={h.labelPlaceholder}
          className="mt-3 w-full rounded border border-[var(--ui-border)] bg-transparent px-3 py-2 text-sm focus:border-[var(--printmd-link-color,#2563eb)] focus:outline-none"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={close}
            className="rounded border border-[var(--ui-border)] px-4 py-2 text-sm hover:bg-[var(--ui-bg-hover)]"
          >
            {h.cancel}
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={busy}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {h.keep}
          </button>
        </div>
      </div>
    </>
  );
}

export default SaveVersionDialog;
