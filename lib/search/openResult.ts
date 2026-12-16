/**
 * Open a find result: show its document in a tab, then bring the match into
 * view in the editor, or in the preview when no editor is on screen.
 */
import { useDocumentsStore } from '@/stores/documentsStore';
import { useTabsStore } from '@/stores/tabsStore';
import { requestReveal, type SourceSpot } from '@/lib/editor/editorBridge';
import type { SearchSource } from './engine';

/** The tab showing `source`, opening one for a saved document that has none. */
function showSource(source: SearchSource): string | null {
  const tabs = useTabsStore.getState();
  const tabId =
    (source.tabId && tabs.tabs.some((t) => t.id === source.tabId) ? source.tabId : null) ??
    (source.documentId ? tabs.tabs.find((t) => t.documentId === source.documentId && !t.compare)?.id : null);
  if (tabId) {
    if (tabs.activeTabId !== tabId) tabs.setActiveTab(tabId);
    return tabId;
  }
  const doc = source.documentId ? useDocumentsStore.getState().getDocument(source.documentId) : undefined;
  if (!doc) return null;
  return tabs.addTab({ documentId: doc.id, content: doc.content, title: doc.name });
}

/**
 * Open the result's document and select `spot` in it. `focusEditor` moves
 * the keyboard to the editor; otherwise it stays in the find panel, so the
 * next result is one key away.
 */
export function openSearchResult(source: SearchSource, spot: SourceSpot | null, focusEditor = false): void {
  const tabId = showSource(source);
  if (!tabId || !spot) return;
  const tab = useTabsStore.getState().tabs.find((t) => t.id === tabId);
  if (!tab) return;
  requestReveal(tab.content, spot, { focus: focusEditor });
}
