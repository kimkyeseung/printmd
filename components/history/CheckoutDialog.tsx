'use client';

import { format } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { confirmCheckout } from '@/lib/history/actions';
import { ConfirmDialog } from '@/components/save/ConfirmDialog';
import { useHistoryStore } from '@/stores/historyStore';
import { toastCheckedOut, toastKeepFailed } from './toasts';

/**
 * "Continue from v3?" when the current text has changes not kept as a
 * version: keep them as a version first (the default), discard them, or stay.
 */
export function CheckoutDialog() {
  const strings = useHistoryStrings();
  const h = strings.history;
  const pending = useHistoryStore((s) => s.pendingCheckout);
  if (!pending) return null;

  const answer = (choice: 'keep' | 'discard') => {
    confirmCheckout(choice).then(
      (result) => {
        if (result) toastCheckedOut(strings, result);
      },
      (error) => toastKeepFailed(strings, error),
    );
  };

  const stats = pending.stats ? ` (+${pending.stats.added} −${pending.stats.removed})` : '';

  return (
    <ConfirmDialog
      isOpen
      title={format(h.checkoutTitle, { seq: String(pending.seq) })}
      message={`${h.checkoutBody}${stats}`}
      cancelLabel={h.cancel}
      confirmLabel={h.checkoutKeep}
      confirmTone="primary"
      onConfirm={() => answer('keep')}
      secondaryAction={{ label: h.checkoutDiscard, onClick: () => answer('discard') }}
      onCancel={() => void confirmCheckout('cancel')}
    />
  );
}

export default CheckoutDialog;
