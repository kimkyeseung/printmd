import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PrintStore, PrintSettings, Margins, HeaderFooterConfig } from '@/types/print';

const defaultSettings: PrintSettings = {
  paperSize: 'A4',
  orientation: 'portrait',
  margins: {
    top: 20,
    right: 20,
    bottom: 20,
    left: 20,
  },
  includeBackground: true,
  // Off until asked for: a PDF of a document usually wants just the document.
  // The templates are ready for when the user ticks Use.
  header: {
    enabled: false,
    left: '{title}',
    center: '',
    right: '{date}',
  },
  footer: {
    enabled: false,
    left: '',
    center: '{page} / {pages}',
    right: '',
  },
};

/** v1: header and footer start off. */
const PRINT_SETTINGS_VERSION = 1;

/**
 * Settings saved before v1 kept the header and footer on because that was the
 * default, not because anyone chose it. Turn off the ones still exactly as
 * they came; one the user has edited stays as it is.
 */
export function migratePrintSettings(persisted: unknown, version: number): { settings?: PrintSettings } {
  const state = (persisted ?? {}) as { settings?: PrintSettings };
  const settings = state.settings;
  if (version >= PRINT_SETTINGS_VERSION || !settings) return state;

  const untouched = (config: HeaderFooterConfig | undefined, defaults: HeaderFooterConfig) =>
    !!config &&
    config.enabled &&
    config.left === defaults.left &&
    config.center === defaults.center &&
    config.right === defaults.right;

  return {
    ...state,
    settings: {
      ...settings,
      header: untouched(settings.header, defaultSettings.header) ? { ...settings.header, enabled: false } : settings.header,
      footer: untouched(settings.footer, defaultSettings.footer) ? { ...settings.footer, enabled: false } : settings.footer,
    },
  };
}

const initialState = {
  settings: defaultSettings,
  isPreviewOpen: false,
  directPrintRequest: 0,
};

export const usePrintStore = create<PrintStore>()(
  persist(
    (set) => ({
      ...initialState,

      updateSettings: (settings: Partial<PrintSettings>) =>
        set((state) => ({
          settings: { ...state.settings, ...settings },
        })),

      updateMargins: (margins: Partial<Margins>) =>
        set((state) => ({
          settings: {
            ...state.settings,
            margins: { ...state.settings.margins, ...margins },
          },
        })),

      updateHeader: (header: Partial<HeaderFooterConfig>) =>
        set((state) => ({
          settings: {
            ...state.settings,
            header: { ...state.settings.header, ...header },
          },
        })),

      updateFooter: (footer: Partial<HeaderFooterConfig>) =>
        set((state) => ({
          settings: {
            ...state.settings,
            footer: { ...state.settings.footer, ...footer },
          },
        })),

      openPreview: () => set({ isPreviewOpen: true }),

      closePreview: () => set({ isPreviewOpen: false }),

      printDirectly: () => set((state) => ({ directPrintRequest: state.directPrintRequest + 1 })),

      finishDirectPrint: () => set({ directPrintRequest: 0 }),
    }),
    {
      name: 'printmd-print',
      version: PRINT_SETTINGS_VERSION,
      migrate: (persisted, version) => migratePrintSettings(persisted, version) as PrintStore,
      partialize: (state) => ({
        settings: state.settings,
      }),
    }
  )
);
