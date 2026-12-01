'use client';

import { memo, useState, useCallback, useSyncExternalStore } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ThemeSelector } from './ThemeSelector';
import { ElementStyleEditor } from './ElementStyleEditor';
import { FontManager } from './FontManager';
import { ColorPresetEditor } from './ColorPresetEditor';
import { useStyleStore, useUIStore } from '@/stores';
import type { StylePanelTab as Tab } from '@/stores/uiStore';
import { ToastContainer, showToast } from '@/components/ui/Toast';
import { useClientDictionary } from '@/hooks/useClientLocale';

interface StylePanelProps {
  onClose: () => void;
}

function useTemporalCanUndoRedo() {
  const temporal = useStyleStore.temporal;
  const canUndo = useSyncExternalStore(
    temporal.subscribe,
    () => temporal.getState().pastStates.length > 0,
    () => false,
  );
  const canRedo = useSyncExternalStore(
    temporal.subscribe,
    () => temporal.getState().futureStates.length > 0,
    () => false,
  );
  return { canUndo, canRedo };
}

export const StylePanel = memo(function StylePanel({ onClose }: StylePanelProps) {
  // In the UI store so clicking an element in the preview can switch to 편집.
  const activeTab = useUIStore((state) => state.stylePanelTab);
  const setActiveTab = useUIStore((state) => state.setStylePanelTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const t = useClientDictionary().stylePanel;

  const currentTheme = useStyleStore((state) => state.currentTheme);
  const setTheme = useStyleStore((state) => state.setTheme);
  const resetToDefault = useStyleStore((state) => state.resetToDefault);
  const customThemes = useStyleStore(useShallow((state) => state.customThemes));
  const saveCustomTheme = useStyleStore((state) => state.saveCustomTheme);
  const loadCustomTheme = useStyleStore((state) => state.loadCustomTheme);
  const deleteCustomTheme = useStyleStore((state) => state.deleteCustomTheme);
  const renameCustomTheme = useStyleStore((state) => state.renameCustomTheme);
  const importCustomTheme = useStyleStore((state) => state.importCustomTheme);
  const elementStyles = useStyleStore(useShallow((state) => state.elementStyles));

  const { canUndo, canRedo } = useTemporalCanUndoRedo();
  const undo = () => useStyleStore.temporal.getState().undo();
  const redo = () => useStyleStore.temporal.getState().redo();

  const handleResetClick = useCallback(() => {
    if (confirmReset) {
      resetToDefault();
      setConfirmReset(false);
      showToast(t.resetComplete, 'info');
    } else {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
    }
  }, [confirmReset, resetToDefault, t]);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'edit', label: t.tabs.edit },
    { key: 'preset', label: t.tabs.preset },
    { key: 'color', label: t.tabs.color },
    { key: 'font', label: t.tabs.font },
  ];

  return (
    <aside
      className="relative flex h-full w-full flex-col border-l border-[var(--ui-border)] bg-[var(--background)] md:w-auto"
      aria-labelledby="style-panel-title"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--ui-border)] px-4 py-3">
        <h2 id="style-panel-title" className="font-medium">{t.title}</h2>
        <button
          onClick={onClose}
          className="rounded p-1.5 hover:bg-[var(--ui-bg-hover)]"
          aria-label={t.closeLabel}
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--ui-border)]" role="tablist" aria-label={t.title}>
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex-1 px-3 py-2.5 text-sm ${
              activeTab === key
                ? 'border-b-2 border-[var(--printmd-link-color)] font-medium'
                : 'text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)]'
            }`}
            role="tab"
            aria-selected={activeTab === key}
            aria-controls={`tabpanel-${key}`}
            id={`tab-${key}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      {/* Reserve the scrollbar's width even when it isn't shown, so switching
          to a short element (e.g. hr) doesn't widen the content and re-wrap
          the element chips. */}
      <div className="flex-1 overflow-y-auto p-4 [scrollbar-gutter:stable]">
        {activeTab === 'preset' && (
          <ThemeSelector
            currentTheme={currentTheme}
            onSelect={setTheme}
            customThemes={customThemes}
            onLoadCustom={loadCustomTheme}
            onDeleteCustom={deleteCustomTheme}
            onSaveCustom={saveCustomTheme}
            onRenameCustom={renameCustomTheme}
            onImportCustom={importCustomTheme}
            elementStyles={elementStyles}
          />
        )}

        {activeTab === 'edit' && (
          <ElementStyleEditor />
        )}

        {activeTab === 'color' && (
          <ColorPresetEditor />
        )}

        {activeTab === 'font' && (
          <FontManager />
        )}
      </div>

      {/* Footer */}
      <div className="flex gap-2 border-t border-[var(--ui-border)] p-3">
        <button
          onClick={() => undo()}
          disabled={!canUndo}
          className="flex items-center gap-1.5 rounded border border-[var(--ui-border)] px-3 py-2 text-sm hover:bg-[var(--ui-bg-hover)] disabled:opacity-30"
          aria-label={t.undo}
          title={t.undo}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a5 5 0 015 5v2M3 10l4-4M3 10l4 4" />
          </svg>
          {t.undo}
        </button>
        <button
          onClick={() => redo()}
          disabled={!canRedo}
          className="flex items-center gap-1.5 rounded border border-[var(--ui-border)] px-3 py-2 text-sm hover:bg-[var(--ui-bg-hover)] disabled:opacity-30"
          aria-label={t.redo}
          title={t.redo}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10H11a5 5 0 00-5 5v2m15-7l-4-4m4 4l-4 4" />
          </svg>
          {t.redo}
        </button>
        <button
          onClick={handleResetClick}
          className={`flex-1 rounded border px-3 py-2 text-sm ${
            confirmReset
              ? 'border-red-300 bg-red-50 text-red-600 hover:bg-red-100'
              : 'border-[var(--ui-border)] hover:bg-[var(--ui-bg-hover)]'
          }`}
        >
          {confirmReset ? t.resetConfirm : t.resetAll}
        </button>
      </div>

      <ToastContainer />
    </aside>
  );
});

export default StylePanel;
