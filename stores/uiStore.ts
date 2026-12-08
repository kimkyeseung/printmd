import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { EditableElement } from '@/types/style';
import type { AlertType } from '@/lib/markdown/alertTypes';
import {
  DEFAULT_COMPARE_OPTIONS,
  type CompareMode,
  type CompareOptions,
  type SaveVersionPromptSetting,
} from '@/types/history';

export type ViewMode = 'split' | 'editor' | 'preview';

export type StylePanelTab = 'preset' | 'edit' | 'color' | 'font';

export interface SpacingHighlight {
  element: EditableElement;
  type: 'margin' | 'padding';
  side: 'top' | 'bottom' | 'left' | 'right';
}

export interface UIState {
  viewMode: ViewMode;
  isStylePanelOpen: boolean;
  isSidebarOpen: boolean;
  isFullscreen: boolean;
  editorWidth: number;
  stylePanelWidth: number;
  spacingHighlight: SpacingHighlight | null;
  /** The style panel's open tab. */
  stylePanelTab: StylePanelTab;
  /** The element the style panel's 편집 tab is editing. */
  styleElement: EditableElement;
  /**
   * The alert kind picked in the preview, so the panel opens that kind's
   * colours; null when the element was chosen from the panel itself.
   */
  styleAlertKind: AlertType | null;
  /** Heading outline beside the preview. */
  isOutlineOpen: boolean;
  isOutlineCollapsed: boolean;
  /** Card offset from the preview's top-right corner, in px. */
  outlinePosition: { top: number; right: number };
  /** The "Tools" link list in the expanded document sidebar; folded until opened. */
  isSidebarToolsOpen: boolean;
  /** The "Learn more" link list in the expanded document sidebar; folded until opened. */
  isSidebarLinksOpen: boolean;
  /** Version history panel, in the style panel's place; the two are never open together. */
  isHistoryPanelOpen: boolean;
  /** After saving changes not kept as a version: ask, always keep one, or never ask. */
  saveVersionPrompt: SaveVersionPromptSetting;
  /** What a new comparison tab starts with: whatever was used last. */
  compareDefaults: { mode: CompareMode; options: CompareOptions };
}

export interface UIActions {
  setViewMode: (mode: ViewMode) => void;
  toggleStylePanel: () => void;
  openStylePanel: () => void;
  closeStylePanel: () => void;
  toggleSidebar: () => void;
  openSidebar: () => void;
  closeSidebar: () => void;
  toggleFullscreen: () => void;
  setEditorWidth: (width: number) => void;
  setStylePanelWidth: (width: number) => void;
  setSpacingHighlight: (highlight: SpacingHighlight | null) => void;
  setStylePanelTab: (tab: StylePanelTab) => void;
  /** Edit `element` in the style panel, switching to its 편집 tab. */
  selectStyleElement: (element: EditableElement, alertKind?: AlertType | null) => void;
  toggleOutline: () => void;
  toggleOutlineCollapsed: () => void;
  setOutlinePosition: (position: { top: number; right: number }) => void;
  toggleSidebarTools: () => void;
  toggleSidebarLinks: () => void;
  openHistoryPanel: () => void;
  closeHistoryPanel: () => void;
  toggleHistoryPanel: () => void;
  setSaveVersionPrompt: (setting: SaveVersionPromptSetting) => void;
  setCompareDefaults: (defaults: { mode?: CompareMode; options?: Partial<CompareOptions> }) => void;
}

export type UIStore = UIState & UIActions;

const initialState: UIState = {
  viewMode: 'split',
  isStylePanelOpen: false,
  isSidebarOpen: false,
  isFullscreen: false,
  editorWidth: 50,
  stylePanelWidth: 360,
  spacingHighlight: null,
  stylePanelTab: 'edit',
  styleElement: 'page',
  styleAlertKind: null,
  isOutlineOpen: false,
  isOutlineCollapsed: false,
  outlinePosition: { top: 16, right: 24 },
  isSidebarToolsOpen: false,
  isSidebarLinksOpen: false,
  isHistoryPanelOpen: false,
  saveVersionPrompt: 'ask',
  compareDefaults: { mode: 'split', options: DEFAULT_COMPARE_OPTIONS },
};

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      ...initialState,

      setViewMode: (viewMode: ViewMode) => set({ viewMode }),

      toggleStylePanel: () =>
        set((state) => ({ isStylePanelOpen: !state.isStylePanelOpen, isHistoryPanelOpen: false })),

      openStylePanel: () => set({ isStylePanelOpen: true, isHistoryPanelOpen: false }),

      closeStylePanel: () => set({ isStylePanelOpen: false }),

      toggleSidebar: () =>
        set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),

      openSidebar: () => set({ isSidebarOpen: true }),

      closeSidebar: () => set({ isSidebarOpen: false }),

      toggleFullscreen: () =>
        set((state) => {
          const newFullscreen = !state.isFullscreen;
          if (newFullscreen) {
            document.documentElement.requestFullscreen?.();
          } else {
            document.exitFullscreen?.();
          }
          return { isFullscreen: newFullscreen };
        }),

      setEditorWidth: (editorWidth: number) =>
        set({ editorWidth: Math.min(Math.max(editorWidth, 20), 80) }),

      setStylePanelWidth: (stylePanelWidth: number) => {
        const maxWidth = typeof window !== 'undefined' ? Math.floor(window.innerWidth * 0.45) : 480;
        set({ stylePanelWidth: Math.min(Math.max(stylePanelWidth, 280), Math.min(maxWidth, 480)) });
      },

      setSpacingHighlight: (spacingHighlight) => set({ spacingHighlight }),

      setStylePanelTab: (stylePanelTab) => set({ stylePanelTab }),

      selectStyleElement: (styleElement, styleAlertKind = null) =>
        set({ styleElement, styleAlertKind, stylePanelTab: 'edit' }),

      toggleOutline: () => set((state) => ({ isOutlineOpen: !state.isOutlineOpen })),

      toggleOutlineCollapsed: () => set((state) => ({ isOutlineCollapsed: !state.isOutlineCollapsed })),

      setOutlinePosition: (outlinePosition) => set({ outlinePosition }),

      toggleSidebarTools: () => set((state) => ({ isSidebarToolsOpen: !state.isSidebarToolsOpen })),

      toggleSidebarLinks: () => set((state) => ({ isSidebarLinksOpen: !state.isSidebarLinksOpen })),

      openHistoryPanel: () => set({ isHistoryPanelOpen: true, isStylePanelOpen: false }),

      closeHistoryPanel: () => set({ isHistoryPanelOpen: false }),

      toggleHistoryPanel: () =>
        set((state) => ({ isHistoryPanelOpen: !state.isHistoryPanelOpen, isStylePanelOpen: false })),

      setSaveVersionPrompt: (saveVersionPrompt) => set({ saveVersionPrompt }),

      setCompareDefaults: ({ mode, options }) =>
        set((state) => ({
          compareDefaults: {
            mode: mode ?? state.compareDefaults.mode,
            options: { ...state.compareDefaults.options, ...options },
          },
        })),
    }),
    {
      name: 'printmd-ui',
      partialize: (state) => ({
        viewMode: state.viewMode,
        isSidebarOpen: state.isSidebarOpen,
        editorWidth: state.editorWidth,
        stylePanelWidth: state.stylePanelWidth,
        isOutlineOpen: state.isOutlineOpen,
        isOutlineCollapsed: state.isOutlineCollapsed,
        outlinePosition: state.outlinePosition,
        isSidebarToolsOpen: state.isSidebarToolsOpen,
        isSidebarLinksOpen: state.isSidebarLinksOpen,
        saveVersionPrompt: state.saveVersionPrompt,
        compareDefaults: state.compareDefaults,
      }),
    }
  )
);
