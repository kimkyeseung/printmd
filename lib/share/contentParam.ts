/**
 * `?content=` links: a short Markdown example carried in the URL as base64 of
 * its UTF-8 bytes, for "try it in the editor" buttons (the cheatsheet). Unlike
 * `?doc=` share links (lib/share/documentUrl.ts) it isn't compressed; it's
 * meant for snippets a few lines long.
 */

export function encodeContentParam(markdown: string): string {
  const bytes = new TextEncoder().encode(markdown);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** The Markdown in a `?content=` value, or null if it isn't valid. */
export function decodeContentParam(value: string): string | null {
  try {
    // URL-safe base64 and lost padding are accepted too.
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '+');
    const binary = atob(normalized + '='.repeat((4 - (normalized.length % 4)) % 4));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}
