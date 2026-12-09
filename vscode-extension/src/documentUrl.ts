import { gzipSync } from 'node:zlib';

/**
 * Same limit as the web app (`lib/share/documentUrl.ts`). Longer `?doc=`
 * values are not handed out; the document goes through the clipboard instead.
 * A test keeps the two in step.
 */
export const MAX_URL_ENCODED_LENGTH = 8000;

export const DEFAULT_BASE_URL = 'https://printmd.app';

/**
 * Gzip + base64url, matching `encodeDocumentToUrl` in the web app byte for
 * byte (Node's CompressionStream is zlib with the same defaults), so the
 * app's `decodeDocumentFromUrl` reads it. Done with Buffer instead of
 * `btoa(String.fromCharCode(...bytes))` so very large documents don't blow
 * the argument limit.
 */
export function encodeDocument(content: string): string {
  return gzipSync(Buffer.from(content, 'utf8')).toString('base64url');
}

/** `https://printmd.app/` → `https://printmd.app`; blank → the default. */
export function normalizeBaseUrl(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  return trimmed || DEFAULT_BASE_URL;
}

export type OpenPlan =
  /** Nothing to send. */
  | { kind: 'empty' }
  /** The whole document fits in `?doc=`. */
  | { kind: 'url'; url: string }
  /** Too long for a link: copy `content` and open the app's start page. */
  | { kind: 'clipboard'; url: string; content: string };

/** Decide how a document reaches printmd. */
export function planOpen(
  content: string,
  baseUrl: string,
  encode: (content: string) => string = encodeDocument,
): OpenPlan {
  if (content.trim().length === 0) return { kind: 'empty' };

  const base = normalizeBaseUrl(baseUrl);
  const encoded = encode(content);
  if (encoded.length > MAX_URL_ENCODED_LENGTH) {
    return { kind: 'clipboard', url: `${base}/`, content };
  }
  return { kind: 'url', url: `${base}/?doc=${encoded}` };
}
