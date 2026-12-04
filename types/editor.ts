import type { CompareTabState } from './history';

export interface Tab {
  id: string;
  documentId: string | null;
  title: string;
  content: string;
  lastSavedContent: string;
  isDirty: boolean;
  /**
   * Set on a comparison tab, which shows two documents or versions side by
   * side instead of an editor. Such a tab has no document, no content and is
   * never dirty.
   */
  compare?: CompareTabState;
}

export interface TabsState {
  tabs: Tab[];
  activeTabId: string | null;
}

export interface TabsActions {
  addTab: (options?: {
    documentId?: string | null;
    content?: string;
    title?: string;
    /** Start with unsaved changes: the content exists nowhere else (a shared link). */
    unsaved?: boolean;
  }) => string;
  removeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  updateTabContent: (tabId: string, content: string) => void;
  markTabSaved: (tabId: string, documentId?: string, title?: string) => void;
  /** Sync a document tab with its saved content after a reload, keeping unsaved edits. */
  restoreTabFromDocument: (tabId: string, savedContent: string) => void;
  updateTabTitle: (tabId: string, title: string) => void;
  getActiveTab: () => Tab | undefined;
  /** Open a comparison tab and make it active. */
  addCompareTab: (state: CompareTabState) => string;
  updateCompareTab: (tabId: string, patch: Partial<CompareTabState>) => void;
  /** Replace a tab's content and treat it as saved: going back to a version. */
  replaceTabContent: (tabId: string, content: string) => void;
}

export type TabsStore = TabsState & TabsActions;

export interface EditorState {
  sourceUrl: string | null;
}

export interface EditorActions {
  setSourceUrl: (url: string | null) => void;
  reset: () => void;
}

export type EditorStore = EditorState & EditorActions;

export type ToolbarAction =
  | 'bold'
  | 'italic'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'link'
  | 'image'
  | 'code'
  | 'codeblock'
  | 'hr'
  | 'quote'
  | 'ul'
  | 'ol';

export interface EditorProps {
  value: string;
  onChange: (value: string) => void;
}

export interface ToolbarProps {
  onAction: (action: ToolbarAction) => void;
}
