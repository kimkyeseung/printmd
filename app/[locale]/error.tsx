'use client';

import { useEffect } from 'react';
import { isChunkLoadError, reloadForNewVersion } from '@/lib/chunkReload';
import { useAppStrings } from '@/lib/i18n/appStrings';

/**
 * Render errors under [locale] land here instead of Next's bare
 * "Application error" screen. A missing chunk (a tab left open across a
 * deployment) reloads straight into the current deployment; anything else
 * offers a retry and a reload.
 */
export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const text = useAppStrings();

  useEffect(() => {
    console.error(error);
    if (isChunkLoadError(error)) reloadForNewVersion();
  }, [error]);

  return (
    <div
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center text-foreground"
    >
      <h1 className="text-xl font-semibold">{text.errorPage.title}</h1>
      <p className="max-w-md text-sm text-[var(--ui-text-muted)]">{text.errorPage.description}</p>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-md bg-[var(--printmd-link-color)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          {text.errorPage.reload}
        </button>
        <button
          type="button"
          onClick={reset}
          className="rounded-md border border-[var(--ui-border)] px-4 py-2 text-sm font-medium hover:bg-[var(--ui-bg-hover)]"
        >
          {text.errorPage.retry}
        </button>
      </div>
    </div>
  );
}
