/**
 * What the find panel searches: every saved document and every open tab.
 *
 * A document open in a tab is searched as the tab has it, so a hit is where
 * the user sees it, unsaved edits included. A tab with no document (a draft,
 * a file opened from disk) is searched too. Comparison tabs have no text.
 */
import type { Document, Folder } from '@/stores/documentsStore';
import type { Tab } from '@/types/editor';
import { tabDisplayTitle } from '@/lib/editor/tabTitle';
import type { SearchSource } from './engine';

export type SearchScope = 'all' | 'current';

function folderPaths(folders: Folder[]): Map<string, string> {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const paths = new Map<string, string>();
  const pathOf = (id: string, seen = new Set<string>()): string => {
    const known = paths.get(id);
    if (known !== undefined) return known;
    const folder = byId.get(id);
    // Unknown ids (the root, a deleted folder) and cycles end the path.
    if (!folder || seen.has(id)) return '';
    seen.add(id);
    const parent = folder.parentId ? pathOf(folder.parentId, seen) : '';
    const path = parent ? `${parent}/${folder.name}` : folder.name;
    paths.set(id, path);
    return path;
  };
  for (const folder of folders) pathOf(folder.id);
  return paths;
}

export function collectSources(
  documents: Document[],
  folders: Folder[],
  tabs: Tab[],
  activeTabId: string | null,
  scope: SearchScope = 'all',
): SearchSource[] {
  const paths = folderPaths(folders);
  const tabByDocument = new Map<string, Tab>();
  for (const tab of tabs) {
    if (tab.documentId && !tab.compare && !tabByDocument.has(tab.documentId)) tabByDocument.set(tab.documentId, tab);
  }

  const sources: SearchSource[] = documents.map((doc) => {
    const tab = tabByDocument.get(doc.id);
    return {
      key: doc.id,
      documentId: doc.id,
      tabId: tab?.id ?? null,
      name: doc.name,
      folderPath: paths.get(doc.folderId) ?? '',
      // A clean tab holds the saved text (or nothing yet, right after a reload).
      content: tab?.isDirty ? tab.content : doc.content,
      isDirty: tab?.isDirty ?? false,
      isActive: tab !== undefined && tab.id === activeTabId,
      updatedAt: doc.updatedAt,
    };
  });

  for (const tab of tabs) {
    if (tab.compare || tab.documentId !== null) continue;
    sources.push({
      key: `tab:${tab.id}`,
      documentId: null,
      tabId: tab.id,
      name: tabDisplayTitle(tab),
      folderPath: '',
      content: tab.content,
      isDirty: tab.isDirty,
      isActive: tab.id === activeTabId,
      updatedAt: 0,
    });
  }

  return scope === 'current' ? sources.filter((s) => s.isActive) : sources;
}
