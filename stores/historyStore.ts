import { create } from 'zustand';
import type { DiffStats, VersionMeta } from '@/types/history';
import { getVersionContent, listVersions } from '@/lib/history/versions';
import { useDocumentsStore } from './documentsStore';

/** The "keep this as a new version too?" prompt shown after saving. */
export interface SavePrompt {
  documentId: string;
  tabId: string;
  /** The text as saved: this is what gets kept, whatever happens in the editor after. */
  content: string;
  /** "Since v5"; null when the document has no version yet. */
  baseSeq: number | null;
  /** Lines changed since that version; null until worked out (or with no version). */
  stats: DiffStats | null;
}

export interface PendingCheckout {
  documentId: string;
  versionId: string;
  seq: number;
  /** The tab the document is open in, if any. */
  tabId: string | null;
  /** The current text, which has changes not kept as a version. */
  current: string;
  stats: DiffStats | null;
}

/** "Save as new version…": the dialog asking for the version's name. */
export interface VersionDialog {
  tabId: string;
  documentId: string;
  baseSeq: number | null;
}

export interface ViewedVersion {
  documentId: string;
  versionId: string;
  content: string;
}

/**
 * Version history state for the UI. Nothing here is persisted: versions live
 * in IndexedDB (lib/history/versions.ts) and this only caches what's shown.
 */
interface HistoryState {
  /** documentId → versions, newest first; undefined until read. */
  versions: Record<string, VersionMeta[] | undefined>;
  /** documentId → the head version's text; null = no version; undefined = not read yet. */
  headContent: Record<string, string | null | undefined>;
  prompt: SavePrompt | null;
  viewing: ViewedVersion | null;
  pendingCheckout: PendingCheckout | null;
  versionDialog: VersionDialog | null;
  /** "Pick two to compare" mode in the panel. */
  selecting: boolean;
  selection: string[];
}

interface HistoryActions {
  loadVersions: (documentId: string) => Promise<VersionMeta[]>;
  /** The head version's text, read once and cached. */
  ensureHeadContent: (documentId: string) => Promise<string | null>;
  setHeadContent: (documentId: string, content: string | null) => void;
  setPrompt: (prompt: SavePrompt | null) => void;
  setViewing: (viewing: ViewedVersion | null) => void;
  setPendingCheckout: (pending: PendingCheckout | null) => void;
  setVersionDialog: (dialog: VersionDialog | null) => void;
  setSelecting: (selecting: boolean) => void;
  /** Pick or unpick a version; picking a third drops the first. */
  toggleSelected: (versionId: string) => void;
  /** Forget what's cached for a document (after it is deleted). */
  forget: (documentId: string) => void;
}

export type HistoryStore = HistoryState & HistoryActions;

export const useHistoryStore = create<HistoryStore>()((set, get) => ({
  versions: {},
  headContent: {},
  prompt: null,
  viewing: null,
  pendingCheckout: null,
  versionDialog: null,
  selecting: false,
  selection: [],

  loadVersions: async (documentId) => {
    const versions = await listVersions(documentId);
    set((state) => ({ versions: { ...state.versions, [documentId]: versions } }));
    return versions;
  },

  ensureHeadContent: async (documentId) => {
    const cached = get().headContent[documentId];
    if (cached !== undefined) return cached;
    const headId = useDocumentsStore.getState().getDocument(documentId)?.headVersionId;
    let content: string | null = null;
    if (headId) {
      content = (await getVersionContent(headId)) ?? null;
      // The version is gone (site data partly cleared): treat the document
      // as one without versions rather than pointing at nothing.
      if (content === null) useDocumentsStore.getState().setHeadVersion(documentId, undefined);
    }
    get().setHeadContent(documentId, content);
    return content;
  },

  setHeadContent: (documentId, content) =>
    set((state) => ({ headContent: { ...state.headContent, [documentId]: content } })),

  setPrompt: (prompt) => set({ prompt }),

  setViewing: (viewing) => set({ viewing }),

  setPendingCheckout: (pendingCheckout) => set({ pendingCheckout }),

  setVersionDialog: (versionDialog) => set({ versionDialog }),

  setSelecting: (selecting) => set({ selecting, selection: [] }),

  toggleSelected: (versionId) =>
    set((state) => {
      if (state.selection.includes(versionId)) {
        return { selection: state.selection.filter((id) => id !== versionId) };
      }
      return { selection: [...state.selection, versionId].slice(-2) };
    }),

  forget: (documentId) =>
    set((state) => {
      const versions = { ...state.versions };
      const headContent = { ...state.headContent };
      delete versions[documentId];
      delete headContent[documentId];
      return {
        versions,
        headContent,
        prompt: state.prompt?.documentId === documentId ? null : state.prompt,
        viewing: state.viewing?.documentId === documentId ? null : state.viewing,
      };
    }),
}));
