'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { format } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { compareWithCurrent, requestCheckout } from '@/lib/history/actions';
import { dayTimeLabel } from '@/lib/history/format';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore, type ViewedVersion } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import { toastCheckedOut, toastKeepFailed } from './toasts';

/**
 * The strip above a version being viewed: which one it is, and what to do
 * from here. Viewing ends with [Close], Esc, switching tabs or picking
 * another version.
 */
export function VersionViewBanner({ viewing }: { viewing: ViewedVersion }) {
  const strings = useHistoryStrings();
  const h = strings.history;
  const locale = useParams()?.locale as string | undefined;
  const version = useHistoryStore((s) => s.versions[viewing.documentId]?.find((v) => v.id === viewing.versionId));
  const headId = useDocumentsStore((s) => s.documents.find((d) => d.id === viewing.documentId)?.headVersionId);
  const close = () => useHistoryStore.getState().setViewing(null);

  // Another tab coming to the front ends the viewing.
  useEffect(() => {
    const check = () => {
      const { tabs, activeTabId } = useTabsStore.getState();
      const active = tabs.find((t) => t.id === activeTabId);
      if (active?.documentId !== viewing.documentId) useHistoryStore.getState().setViewing(null);
    };
    check();
    return useTabsStore.subscribe(check);
  }, [viewing.documentId]);

  const checkout = () => {
    requestCheckout(viewing.documentId, viewing.versionId).then(
      (result) => {
        if (result) toastCheckedOut(strings, result);
      },
      (error) => toastKeepFailed(strings, error),
    );
  };

  const seq = version?.seq ?? 0;
  const details = version
    ? [dayTimeLabel(version.createdAt, locale, h), version.label].filter(Boolean).join(' · ')
    : '';

  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--ui-border)] bg-[var(--ui-bg-hover)] px-3 py-2 text-sm"
      role="status"
    >
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <svg className="h-4 w-4 shrink-0 text-[var(--ui-text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
        <span className="truncate">
          <span className="font-medium">{format(h.viewing, { seq: String(seq) })}</span>
          {details && <span className="text-[var(--ui-text-muted)]"> · {details}</span>}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => compareWithCurrent(viewing.documentId, viewing.versionId)}
          className="rounded border border-[var(--ui-border)] bg-[var(--background)] px-2.5 py-1 text-xs hover:bg-[var(--ui-bg-hover)]"
        >
          {h.compareNow}
        </button>
        {viewing.versionId !== headId && (
          <button
            type="button"
            onClick={checkout}
            className="rounded border border-[var(--ui-border)] bg-[var(--background)] px-2.5 py-1 text-xs hover:bg-[var(--ui-bg-hover)]"
          >
            {h.checkout}
          </button>
        )}
        <button
          type="button"
          onClick={close}
          className="rounded px-2.5 py-1 text-xs text-[var(--ui-text-muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
        >
          {h.closeView} <kbd className="ml-1 font-mono text-[10px] opacity-70">Esc</kbd>
        </button>
      </span>
    </div>
  );
}

export default VersionViewBanner;
