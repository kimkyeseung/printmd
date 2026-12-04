import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";
import { LOCALE_COOKIE, locales, pickLocale } from "../lib/i18n/config";
import { editorLocale, OFFLINE_PAGE_URL, offlineShellUrl } from "../lib/pwa/offline";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/** The language picked in the switcher, where the browser lets a worker read cookies. */
async function chosenLocale(): Promise<string | undefined> {
  const { cookieStore } = self as unknown as {
    cookieStore?: { get(name: string): Promise<{ value?: string } | null> };
  };
  try {
    return (await cookieStore?.get(LOCALE_COOKIE))?.value;
  } catch {
    return undefined;
  }
}

// proxy.ts redirects `/` to the reader's locale. Offline that redirect can't
// be fetched, so the worker makes the same choice. The installed app starts
// at `/` (manifest start_url), and the offline page links there.
const rootNavigation: RuntimeCaching = {
  matcher: ({ request, url, sameOrigin }) =>
    sameOrigin && request.mode === "navigate" && url.pathname === "/",
  handler: new NetworkOnly({
    plugins: [
      {
        async handlerDidError({ request }) {
          const url = new URL(request.url);
          const locale = pickLocale(await chosenLocale(), self.navigator.languages);
          return Response.redirect(new URL(`/${locale}${url.search}`, url.origin).href, 302);
        },
      },
    ],
  }),
};

const isDocument = (request: Request) => request.destination === "document";

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [rootNavigation, ...defaultCache],
  fallbacks: {
    entries: [
      // The editor opens from its precached copy, which a new deployment
      // replaces, so it still works after the runtime cache has expired or
      // dropped the page.
      ...locales.map((locale) => ({
        url: offlineShellUrl(locale),
        matcher: ({ request }: { request: Request }) =>
          isDocument(request) && editorLocale(new URL(request.url).pathname) === locale,
      })),
      {
        url: OFFLINE_PAGE_URL,
        matcher: ({ request }) => isDocument(request),
      },
    ],
  },
});

serwist.addEventListeners();
