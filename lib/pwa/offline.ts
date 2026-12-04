import { isLocale, type Locale } from '../i18n/config';

/*
 * What the service worker (app/sw.ts) shows offline, and what next.config.ts
 * precaches for it. Relative imports only: next.config.ts loads this too.
 */

/** The page for any page the browser has no copy of while offline. */
export const OFFLINE_PAGE_URL = '/~offline';

/**
 * The precached copy of a locale's editor page. The query keeps it apart from
 * `/ko` itself: the precache answers its own URLs from the cache, and the
 * editor page should still come from the network while online, so a new
 * deployment reaches readers on their first visit. The copy is only used when
 * the network fails.
 */
export function offlineShellUrl(locale: Locale): string {
  return `/${locale}?offline-shell`;
}

/** The locale whose editor page `pathname` is (`/ko`, `/ko/`), or null for any other page. */
export function editorLocale(pathname: string): Locale | null {
  const segment = /^\/([^/]+)\/?$/.exec(pathname)?.[1];
  return isLocale(segment) ? segment : null;
}
