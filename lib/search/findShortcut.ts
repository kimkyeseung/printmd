/**
 * Ctrl/⌘+F outside the editor: open the find panel instead of the browser's
 * find bar. The editor keeps its own (CodeMirror) search, which handles the
 * key before the page does.
 *
 * The browser's find stays one key away: pressing the shortcut again while
 * the find panel's input has focus is left to the browser. It is also left
 * alone where the panel can't be shown (a narrow window hides the sidebar)
 * and while a modal dialog is open.
 */
import { useSearchStore } from '@/stores/searchStore';

/** The sidebar (and so the panel) shows from Tailwind's `md` breakpoint. */
const SIDEBAR_MEDIA = '(min-width: 768px)';

/** Selected page text worth searching for: one line, not too long. */
function selectedQuery(): string | undefined {
  const text = window.getSelection()?.toString().trim() ?? '';
  return text && !text.includes('\n') && text.length <= 200 ? text : undefined;
}

/** Whether the shortcut was taken; the caller then prevents the browser's find. */
export function openFindFromShortcut(target: EventTarget | null): boolean {
  if (target instanceof Element && target.closest('[data-find-input]')) return false;
  if (document.querySelector('[aria-modal="true"]')) return false;
  if (!window.matchMedia(SIDEBAR_MEDIA).matches) return false;
  useSearchStore.getState().openSearch(selectedQuery());
  return true;
}
