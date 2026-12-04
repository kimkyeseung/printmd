'use client';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** 'danger' (red, the default) for deleting; 'primary' when confirming is the safe choice. */
  confirmTone?: 'danger' | 'primary';
  /** A third choice between cancel and confirm, shown as a risky one (red text). */
  secondaryAction?: { label: string; onClick: () => void };
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  confirmTone = 'danger',
  secondaryAction,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[60] bg-black/40"
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div
        className={`fixed left-1/2 top-1/2 z-[61] w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--ui-border)] bg-[var(--background)] p-6 shadow-xl ${
          secondaryAction ? 'max-w-md' : 'max-w-sm'
        }`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
      >
        <h3 id="confirm-title" className="text-lg font-semibold">
          {title}
        </h3>
        <p id="confirm-message" className="mt-2 whitespace-pre-line text-sm text-[var(--ui-text-muted)]">
          {message}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded border border-[var(--ui-border)] px-4 py-2 text-sm hover:bg-[var(--ui-bg-hover)]"
          >
            {cancelLabel}
          </button>
          {secondaryAction && (
            <button
              onClick={secondaryAction.onClick}
              className="rounded border border-[var(--ui-border)] px-4 py-2 text-sm text-red-600 hover:bg-[var(--ui-bg-hover)] dark:text-red-400"
            >
              {secondaryAction.label}
            </button>
          )}
          <button
            onClick={onConfirm}
            // With three choices the safe one gets focus, so Enter can't lose work.
            autoFocus={!!secondaryAction}
            className={`rounded px-4 py-2 text-sm text-white ${
              confirmTone === 'primary' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-red-500 hover:bg-red-600'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
