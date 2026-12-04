/**
 * The version history panel's shortcut: ⌘⌥⇧H on a Mac, Ctrl+Alt+Shift+H
 * elsewhere (as in Google Docs).
 *
 * ⌘⌥H alone is the Mac's "Hide Others", which the browser's menu takes
 * before the page sees it.
 */
export const HISTORY_SHORTCUT_LABEL = '⌘⌥⇧H';

export function isHistoryShortcut(e: KeyboardEvent, isMac: boolean): boolean {
  if (!e.altKey || !e.shiftKey) return false;
  if (isMac) {
    // Option changes the letter (⌥⇧H types Ó), so go by the key's place.
    return e.metaKey && !e.ctrlKey && e.code === 'KeyH';
  }
  // AltGr is Ctrl+Alt on Windows and types letters with some layouts; those
  // come through as another key, so only a plain H counts.
  return e.ctrlKey && !e.metaKey && (e.key === 'h' || e.key === 'H');
}
