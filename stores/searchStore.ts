import { create } from 'zustand';
import type { SearchScope } from '@/lib/search/sources';
import { useUIStore } from './uiStore';

/**
 * The find panel in the document sidebar. Kept for the session only: a
 * search is a passing thing, and the query may be something private.
 */
interface SearchState {
  isOpen: boolean;
  query: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  scope: SearchScope;
  /** Bumped to ask the panel to focus and select its input. */
  focusRequest: number;
  /** The panel opened the collapsed sidebar, so closing it folds it again. */
  openedSidebar: boolean;
}

interface SearchActions {
  /** Open the panel (and the sidebar), focusing its input; `query` replaces the current one. */
  openSearch: (query?: string) => void;
  closeSearch: () => void;
  setQuery: (query: string) => void;
  toggleCaseSensitive: () => void;
  toggleWholeWord: () => void;
  setScope: (scope: SearchScope) => void;
}

export const useSearchStore = create<SearchState & SearchActions>()((set, get) => ({
  isOpen: false,
  query: '',
  caseSensitive: false,
  wholeWord: false,
  scope: 'all',
  focusRequest: 0,
  openedSidebar: false,

  openSearch: (query) => {
    const ui = useUIStore.getState();
    const openedSidebar = get().isOpen ? get().openedSidebar : !ui.isSidebarOpen;
    if (!ui.isSidebarOpen) ui.openSidebar();
    set((state) => ({
      isOpen: true,
      openedSidebar,
      query: query ?? state.query,
      focusRequest: state.focusRequest + 1,
    }));
  },

  closeSearch: () => {
    if (get().openedSidebar) useUIStore.getState().closeSidebar();
    set({ isOpen: false, openedSidebar: false });
  },

  setQuery: (query) => set({ query }),
  toggleCaseSensitive: () => set((s) => ({ caseSensitive: !s.caseSensitive })),
  toggleWholeWord: () => set((s) => ({ wholeWord: !s.wholeWord })),
  setScope: (scope) => set({ scope }),
}));
