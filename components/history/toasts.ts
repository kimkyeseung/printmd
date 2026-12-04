import { toast } from 'sonner';
import { format } from '@/lib/i18n/appStrings';
import type { HistoryStrings } from '@/lib/i18n/historyStrings';
import type { CheckoutResult } from '@/lib/history/actions';
import { useUIStore } from '@/stores/uiStore';

/** "Kept a new version (v6)", with a button that opens the history panel. */
export function toastKept(h: HistoryStrings, seq: number, opts: { saved?: boolean; settingChanged?: boolean } = {}) {
  const message = format(opts.saved ? h.history.savedAndKept : h.history.kept, { seq: String(seq) });
  toast.success(message, {
    description: opts.settingChanged ? h.history.settingChanged : undefined,
    action: { label: h.history.viewHistory, onClick: () => useUIStore.getState().openHistoryPanel() },
  });
}

export function toastKeepFailed(h: HistoryStrings, error: unknown) {
  console.warn('Could not keep a version', error);
  toast.error(h.history.keepFailed);
}

export function toastUnchanged(h: HistoryStrings, headSeq: number | null) {
  toast.info(format(h.history.unchanged, { seq: String(headSeq ?? '') }));
}

/** "Continuing from v3. The 3 later versions are still in the history." */
export function toastCheckedOut(h: HistoryStrings, result: CheckoutResult) {
  const first = format(h.history.checkedOut, { seq: String(result.seq) });
  const later = result.laterCount > 0 ? format(h.history.laterKept, { count: String(result.laterCount) }) : undefined;
  toast.success(first, { description: later });
}
