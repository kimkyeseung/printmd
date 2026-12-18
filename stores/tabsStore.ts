import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Tab, TabsState, TabsStore } from '@/types/editor';
import { createDebouncedStorage } from '@/lib/storage/debouncedStorage';
import { DEFAULT_TAB_TITLE } from '@/lib/editor/tabTitle';
import { useUIStore } from './uiStore';

type PersistedTab = Pick<Tab, 'id' | 'documentId' | 'title' | 'content' | 'isDirty' | 'compare'>;

interface PersistedTabs {
  tabs: PersistedTab[];
  activeTabId: string | null;
}

/**
 * Persist a tab's content only when it exists nowhere else: tabs that were
 * never saved as a document, and saved documents with unsaved edits. A clean
 * document tab is restored from the documents store instead, which keeps
 * localStorage from holding two copies of every open document.
 *
 * A comparison tab keeps only what it compares (ids), never the texts.
 */
export function serializeTabs(state: TabsState): PersistedTabs {
  return {
    tabs: state.tabs.map((t) => ({
      id: t.id,
      documentId: t.documentId,
      title: t.title,
      content: t.documentId === null || t.isDirty ? t.content : '',
      isDirty: t.isDirty,
      ...(t.compare && { compare: t.compare }),
    })),
    activeTabId: state.activeTabId,
  };
}

/**
 * Inverse of serializeTabs. `lastSavedContent` is not stored: for a clean
 * tab it equals the content, and for a document tab it is filled in from the
 * document by `restoreTabFromDocument` once the documents store is available.
 */
export function deserializeTabs(persisted: PersistedTabs): TabsState {
  return {
    tabs: persisted.tabs.map((t) => ({
      ...t,
      lastSavedContent: t.isDirty ? '' : t.content,
    })),
    activeTabId: persisted.activeTabId,
  };
}

/**
 * A tab starts clean, its content taken as already saved, since it usually
 * comes from somewhere that keeps it (a saved document, a file on disk).
 * `unsaved` is for content that exists nowhere else, such as a shared link:
 * it gets the unsaved dot and closing it asks first.
 */
function createTab(options?: Parameters<TabsStore['addTab']>[0]): Tab {
  const content = options?.content ?? '';
  const unsaved = Boolean(options?.unsaved && content);
  return {
    id: crypto.randomUUID(),
    documentId: options?.documentId ?? null,
    title: options?.title ?? DEFAULT_TAB_TITLE,
    content,
    // Matches what deserializeTabs restores for an unsaved tab.
    lastSavedContent: unsaved ? '' : content,
    isDirty: unsaved,
  };
}

export const useTabsStore = create<TabsStore>()(
  persist(
    (set, get) => ({
      tabs: [],
      activeTabId: null,

      addTab: (options) => {
        const tab = createTab(options);
        set((state) => ({
          tabs: [...state.tabs, tab],
          activeTabId: tab.id,
        }));
        return tab.id;
      },

      removeTab: (tabId) => {
        const { tabs, activeTabId } = get();
        const idx = tabs.findIndex((t) => t.id === tabId);
        if (idx === -1) return;

        const newTabs = tabs.filter((t) => t.id !== tabId);

        if (newTabs.length === 0) {
          // Last tab closed — create a new empty tab
          const newTab = createTab();
          set({ tabs: [newTab], activeTabId: newTab.id });
          return;
        }

        let newActiveId = activeTabId;
        if (activeTabId === tabId) {
          // Activate adjacent tab
          const newIdx = idx >= newTabs.length ? newTabs.length - 1 : idx;
          newActiveId = newTabs[newIdx].id;
        }
        set({ tabs: newTabs, activeTabId: newActiveId });
      },

      setActiveTab: (tabId) => {
        set({ activeTabId: tabId });
      },

      updateTabContent: (tabId, content) => {
        set((state) => ({
          tabs: state.tabs.map((t) =>
            t.id === tabId
              ? { ...t, content, isDirty: content !== t.lastSavedContent }
              : t
          ),
        }));
      },

      markTabSaved: (tabId, documentId?, title?) => {
        set((state) => ({
          tabs: state.tabs.map((t) =>
            t.id === tabId
              ? {
                  ...t,
                  isDirty: false,
                  lastSavedContent: t.content,
                  ...(documentId !== undefined && { documentId }),
                  ...(title !== undefined && { title }),
                }
              : t
          ),
        }));
      },

      restoreTabFromDocument: (tabId, savedContent) => {
        set((state) => ({
          tabs: state.tabs.map((t) => {
            if (t.id !== tabId) return t;
            // Unsaved edits survive the reload; otherwise load the document.
            const content = t.isDirty ? t.content : savedContent;
            return {
              ...t,
              content,
              lastSavedContent: savedContent,
              isDirty: content !== savedContent,
            };
          }),
        }));
      },

      updateTabTitle: (tabId, title) => {
        set((state) => ({
          tabs: state.tabs.map((t) =>
            t.id === tabId ? { ...t, title } : t
          ),
        }));
      },

      getActiveTab: () => {
        const { tabs, activeTabId } = get();
        return tabs.find((t) => t.id === activeTabId);
      },

      addCompareTab: (compare) => {
        const tab: Tab = {
          id: crypto.randomUUID(),
          documentId: null,
          title: '',
          content: '',
          lastSavedContent: '',
          isDirty: false,
          compare,
        };
        set((state) => ({ tabs: [...state.tabs, tab], activeTabId: tab.id }));
        return tab.id;
      },

      updateCompareTab: (tabId, patch) => {
        set((state) => ({
          tabs: state.tabs.map((t) =>
            t.id === tabId && t.compare ? { ...t, compare: { ...t.compare, ...patch } } : t
          ),
        }));
      },

      replaceTabContent: (tabId, content) => {
        set((state) => ({
          tabs: state.tabs.map((t) =>
            t.id === tabId ? { ...t, content, lastSavedContent: content, isDirty: false } : t
          ),
        }));
      },
    }),
    {
      name: 'printmd-tabs',
      storage: createJSONStorage(() => createDebouncedStorage()),
      partialize: (state) => serializeTabs(state),
      merge: (persisted, current) => ({
        ...current,
        ...deserializeTabs(persisted as PersistedTabs),
      }),
    }
  )
);

/**
 * Shows a saved document: brings forward the tab it is open in, or opens it in
 * a new one. Returns true when a new tab was opened.
 */
export function openDocumentTab(doc: { id: string; name: string; content: string }): boolean {
  const state = useTabsStore.getState();
  const existing = state.tabs.find((t) => t.documentId === doc.id);
  if (existing) {
    state.setActiveTab(existing.id);
    return false;
  }
  state.addTab({ documentId: doc.id, content: doc.content, title: doc.name });
  return true;
}

/**
 * Opens a blank tab for a new document. A new document starts empty, so in
 * preview-only mode there is nothing to see: switch to the editor. Split view
 * already shows the editor and is left as is.
 */
export function openNewDocumentTab(): string {
  const id = useTabsStore.getState().addTab();
  const ui = useUIStore.getState();
  if (ui.viewMode === 'preview') ui.setViewMode('editor');
  return id;
}
