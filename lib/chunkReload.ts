/*
 * Recovery from version skew between an open tab and the live deployment.
 *
 * A tab keeps running the JavaScript of the deployment it was loaded from.
 * Once a newer deployment replaces it, the old deployment's lazily loaded
 * chunks (dialogs, panels) can 404, and loading one throws ChunkLoadError
 * during render — which took down the whole page. Reloading picks up the
 * current deployment; documents survive it, since they live in localStorage
 * and pending writes are flushed on pagehide.
 */

const RELOAD_AT_KEY = 'printmd:chunk-reload-at';
const NOTICE_KEY = 'printmd:chunk-reload-notice';

/**
 * A second chunk failure this soon after an automatic reload means reloading
 * didn't help (offline, or the chunk is missing from the live deployment too),
 * so the error is left to the error boundary instead of reloading in a loop.
 */
export const RELOAD_GUARD_MS = 60_000;

const CHUNK_ERROR_MESSAGE =
  /Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  if (name === 'ChunkLoadError') return true;
  return typeof message === 'string' && CHUNK_ERROR_MESSAGE.test(message);
}

/**
 * Reloads the page to pick up the current deployment, unless it already did
 * so within RELOAD_GUARD_MS. Returns whether a reload was started.
 */
export function reloadForNewVersion(now = Date.now()): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_AT_KEY));
    if (last && now - last < RELOAD_GUARD_MS) return false;
    sessionStorage.setItem(RELOAD_AT_KEY, String(now));
    sessionStorage.setItem(NOTICE_KEY, '1');
  } catch {
    // Without sessionStorage there is no loop guard: leave it to the boundary.
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * True once after an automatic reload, so the page can tell the user why the
 * dialog they asked for didn't open.
 */
export function takeReloadNotice(): boolean {
  try {
    const pending = sessionStorage.getItem(NOTICE_KEY) === '1';
    if (pending) sessionStorage.removeItem(NOTICE_KEY);
    return pending;
  } catch {
    return false;
  }
}

/**
 * Wraps a next/dynamic loader: when its chunk is gone, reload the page
 * instead of throwing into React. The returned promise then never settles, so
 * the current screen stays up until the reload replaces it.
 */
export function withChunkReload<T>(load: () => Promise<T>): () => Promise<T> {
  return () =>
    load().catch((error: unknown) => {
      if (isChunkLoadError(error) && reloadForNewVersion()) {
        return new Promise<T>(() => {});
      }
      throw error;
    });
}
