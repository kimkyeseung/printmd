'use client';

import { memo, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { useTheme } from 'next-themes';
import type { ViewMode } from '@/stores/uiStore';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { SaveVersionPrompt } from '@/components/history/SaveVersionPrompt';
import { HISTORY_SHORTCUT_LABEL } from '@/lib/history/shortcut';

/**
 * False while rendering on the server and during hydration, true afterwards.
 *
 * Used to hold back what only the client can know — the resolved theme, and
 * whether the document restored from localStorage has slides — which would
 * otherwise be a hydration mismatch. Done without an effect so the component
 * doesn't cascade a render just to record that it mounted.
 */
const subscribeToNothing = () => () => {};
function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  );
}

interface HeaderProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onStylePanelToggle: () => void;
  onPrintClick: () => void;
  /** Straight to the browser's print dialog, without the preview. */
  onDirectPrintClick: () => void;
  onSaveClick: () => void;
  onSaveAsClick: () => void;
  onLoadClick: () => void;
  onOpenFileClick: () => void;
  onOpenFolderClick: () => void;
  onDownloadMd: () => void;
  onDownloadPdf: () => void;
  onShareClick: () => void;
  onSlideMode?: () => void;
  /** "Save as new version…" in the save menu. */
  onSaveAsVersionClick?: () => void;
  /** The version history button beside the save menu. */
  onHistoryClick?: () => void;
  /** "Compare documents…" in the open menu. */
  onCompareClick?: () => void;
  isStylePanelOpen?: boolean;
  isHistoryPanelOpen?: boolean;
  hasCurrentDocument?: boolean;
  hasSlides?: boolean;
}

function ThemeIcon({ theme }: { theme: string | undefined }) {
  if (theme === 'light') {
    return (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    );
  }
  if (theme === 'dark') {
    return (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  );
}

export const Header = memo(function Header({
  viewMode,
  onViewModeChange,
  onStylePanelToggle,
  onPrintClick,
  onDirectPrintClick,
  onSaveClick,
  onSaveAsClick,
  onLoadClick,
  onOpenFileClick,
  onOpenFolderClick,
  onDownloadMd,
  onDownloadPdf,
  onShareClick,
  onSlideMode,
  onSaveAsVersionClick,
  onHistoryClick,
  onCompareClick,
  isStylePanelOpen = false,
  isHistoryPanelOpen = false,
  hasCurrentDocument = false,
  hasSlides = false,
}: HeaderProps) {
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showDownload, setShowDownload] = useState(false);
  const [showOpen, setShowOpen] = useState(false);
  const [showSave, setShowSave] = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const { theme, setTheme, resolvedTheme } = useTheme();
  const isHydrated = useIsHydrated();
  const appText = useAppStrings();
  const t = appText.header;
  const historyText = useHistoryStrings();

  return (
    <header
      className="flex h-11 min-w-0 items-center justify-between border-b border-[var(--ui-border)] px-1 sm:px-4"
      role="banner"
    >
      {/* Logo */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-4">
        <div className="flex items-center gap-1.5">
          <Image src="/icon.svg" alt={t.logoAlt} width={24} height={24} className="rounded" />
          <span className="hidden text-lg font-semibold md:inline">printmd</span>
        </div>

        {/* View mode toggle */}
        <nav
          className="flex items-center rounded-md border border-[var(--ui-border)] p-0.5"
          role="tablist"
          aria-label={t.viewMode}
        >
          <button
            onClick={() => onViewModeChange('editor')}
            className={`rounded px-1.5 py-1 text-xs sm:whitespace-nowrap sm:px-2 ${
              viewMode === 'editor'
                ? 'bg-[var(--ui-bg-hover)]'
                : 'hover:bg-[var(--ui-bg-hover)]'
            }`}
            role="tab"
            id="view-tab-editor"
            aria-selected={viewMode === 'editor'}
            aria-controls="view-panel"
          >
            <span className="hidden sm:inline">{t.editor}</span>
            <span className="sm:hidden">{t.editorShort}</span>
          </button>
          <button
            onClick={() => onViewModeChange('split')}
            className={`hidden md:block rounded px-1.5 py-1 text-xs sm:whitespace-nowrap sm:px-2 ${
              viewMode === 'split'
                ? 'bg-[var(--ui-bg-hover)]'
                : 'hover:bg-[var(--ui-bg-hover)]'
            }`}
            role="tab"
            id="view-tab-split"
            aria-selected={viewMode === 'split'}
            aria-controls="view-panel"
          >
            {t.split}
          </button>
          <button
            onClick={() => onViewModeChange('preview')}
            className={`rounded px-1.5 py-1 text-xs sm:whitespace-nowrap sm:px-2 ${
              viewMode === 'preview'
                ? 'bg-[var(--ui-bg-hover)]'
                : 'hover:bg-[var(--ui-bg-hover)]'
            }`}
            role="tab"
            id="view-tab-preview"
            aria-selected={viewMode === 'preview'}
            aria-controls="view-panel"
          >
            <span className="hidden sm:inline">{t.preview}</span>
            <span className="sm:hidden">{t.previewShort}</span>
          </button>
        </nav>
      </div>

      {/* Actions */}
      {/* Phones: the icon buttons sit flush with a little less padding, and
          the divider and slide mode give up their room, so the bar fits in
          360px. */}
      <div className="flex items-center sm:gap-1">
        {/* Keyboard shortcuts help: for keyboards, so it gives up its room
            first on narrow screens. */}
        <div className="relative hidden lg:block">
          <button
            onClick={() => setShowShortcuts(!showShortcuts)}
            onBlur={() => setTimeout(() => setShowShortcuts(false), 200)}
            className="rounded px-2 py-1.5 text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
            aria-label={t.shortcuts}
            title={t.shortcuts}
            aria-expanded={showShortcuts}
            aria-haspopup="true"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="2" y="6" width="20" height="12" rx="2" strokeWidth={2} />
              <path strokeLinecap="round" strokeWidth={2} d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
            </svg>
          </button>
          {showShortcuts && (
            <div
              className="dropdown-menu absolute right-0 top-full z-50 mt-1 w-56 rounded-lg border border-[var(--ui-border)] p-3 shadow-lg"
              role="menu"
            >
              <div className="text-xs font-semibold text-[var(--ui-text-muted)] mb-2">
                {t.shortcuts}
              </div>
              <div className="space-y-1.5 text-sm">
                <ShortcutItem keys="⌘S" description={t.shortcutSave} />
                <ShortcutItem keys="⌘P" description={t.shortcutPrint} />
                <ShortcutItem keys="⌘F" description={appText.search.shortcut} />
                <ShortcutItem keys="⌘⇧S" description={t.shortcutStyle} />
                <ShortcutItem keys={HISTORY_SHORTCUT_LABEL} description={historyText.history.shortcut} />
                <ShortcutItem keys="F11" description={t.shortcutFullscreen} />
                <ShortcutItem keys="Esc" description={t.shortcutClose} />
              </div>
            </div>
          )}
        </div>

        {/* Open dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowOpen(!showOpen)}
            onBlur={() => setTimeout(() => setShowOpen(false), 200)}
            className="flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)] sm:px-2 sm:text-sm xl:px-3"
            aria-label={t.openOptions}
            title={t.openOptions}
            aria-expanded={showOpen}
            aria-haspopup="true"
          >
            <span className="hidden xl:inline">{t.open}</span>
            <svg className="h-4 w-4 xl:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
            </svg>
            <svg className="h-3 w-3 hidden xl:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {showOpen && (
            <div
              className="dropdown-menu absolute left-0 top-full z-50 mt-1 w-48 rounded-lg border border-[var(--ui-border)] py-1 shadow-lg"
              role="menu"
            >
              <button
                onClick={() => {
                  onOpenFileClick();
                  setShowOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                role="menuitem"
              >
                <svg className="h-4 w-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
                </svg>
                {t.fromFile}
              </button>
              <button
                onClick={() => {
                  onOpenFolderClick();
                  setShowOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                role="menuitem"
              >
                <svg className="h-4 w-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                </svg>
                {t.fromFolder}
              </button>
              <button
                onClick={() => {
                  onLoadClick();
                  setShowOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                role="menuitem"
              >
                <svg className="h-4 w-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                {t.fromSaved}
              </button>
              {onCompareClick && (
                <button
                  onClick={() => {
                    onCompareClick();
                    setShowOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                  role="menuitem"
                >
                  <svg className="h-4 w-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M12 3v18" />
                  </svg>
                  {historyText.compare.open}
                </button>
              )}
            </div>
          )}
        </div>
        {/* Save dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowSave(!showSave)}
            onBlur={() => setTimeout(() => setShowSave(false), 200)}
            className="flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)] sm:px-2 sm:text-sm xl:px-3"
            aria-label={t.saveOptions}
            title={t.saveOptions}
            aria-expanded={showSave}
            aria-haspopup="true"
          >
            <span className="hidden xl:inline">{t.save}</span>
            <svg className="h-4 w-4 xl:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3h11l3 3v13a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2zM8 3v5h7V3M8 21v-7h8v7" />
            </svg>
            <svg className="h-3 w-3 hidden xl:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {showSave && (
            <div
              className="dropdown-menu absolute left-0 top-full z-50 mt-1 w-56 rounded-lg border border-[var(--ui-border)] py-1 shadow-lg"
              role="menu"
            >
              <button
                onClick={() => {
                  onSaveClick();
                  setShowSave(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                role="menuitem"
              >
                <svg className="h-4 w-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
                {t.save}
                {hasCurrentDocument && (
                  <span className="ml-auto text-xs text-[var(--ui-text-muted)]">⌘S</span>
                )}
              </button>
              <button
                onClick={() => {
                  onSaveAsClick();
                  setShowSave(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                role="menuitem"
              >
                <svg className="h-4 w-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                {t.saveAs}
                {!hasCurrentDocument && (
                  <span className="ml-auto text-xs text-[var(--ui-text-muted)]">⌘S</span>
                )}
              </button>
              {onSaveAsVersionClick && (
                <button
                  onClick={() => {
                    onSaveAsVersionClick();
                    setShowSave(false);
                  }}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                  role="menuitem"
                >
                  <svg className="h-4 w-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                  {historyText.history.saveAsVersion}
                </button>
              )}
            </div>
          )}
          <SaveVersionPrompt />
        </div>

        {/* Version history */}
        {onHistoryClick && (
          <button
            onClick={onHistoryClick}
            className={`rounded px-1.5 py-1.5 hover:bg-[var(--ui-bg-hover)] sm:px-2 ${
              isHistoryPanelOpen ? 'bg-[var(--ui-bg-hover)] text-[var(--foreground)]' : 'text-[var(--ui-text-muted)] hover:text-[var(--foreground)]'
            }`}
            aria-label={historyText.history.title}
            aria-pressed={isHistoryPanelOpen}
            title={`${historyText.history.title} (${HISTORY_SHORTCUT_LABEL})`}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3M3.05 11a9 9 0 11.5 4M3 4v4h4" />
            </svg>
          </button>
        )}

        {/* Download dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowDownload(!showDownload)}
            onBlur={() => setTimeout(() => setShowDownload(false), 200)}
            className="flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)] sm:px-2 sm:text-sm xl:px-3"
            aria-label={t.downloadOptions}
            title={t.downloadOptions}
            aria-expanded={showDownload}
            aria-haspopup="true"
          >
            <span className="hidden xl:inline">{t.download}</span>
            <svg className="h-4 w-4 xl:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <svg className="h-3 w-3 hidden xl:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {showDownload && (
            <div
              className="dropdown-menu absolute right-0 top-full z-50 mt-1 w-44 rounded-lg border border-[var(--ui-border)] py-1 shadow-lg"
              role="menu"
            >
              <button
                onClick={() => {
                  onDownloadPdf();
                  setShowDownload(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                role="menuitem"
              >
                <svg className="h-4 w-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                PDF (.pdf)
              </button>
              <button
                onClick={() => {
                  onDownloadMd();
                  setShowDownload(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2"
                role="menuitem"
              >
                <svg className="h-4 w-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Markdown (.md)
              </button>
            </div>
          )}
        </div>

        {/* Share button */}
        <button
          onClick={onShareClick}
          className="flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)] sm:px-2 sm:text-sm xl:px-3"
          aria-label={t.shareDocument}
          title={t.shareDocument}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          <span className="hidden xl:inline">{t.share}</span>
        </button>

        <div className="mx-1 hidden h-5 w-px bg-[var(--ui-border)] sm:block" aria-hidden="true" />

        {/* Theme dropdown (app UI theme) */}
        <div className="relative">
          <button
            onClick={() => setShowTheme(!showTheme)}
            onBlur={() => setTimeout(() => setShowTheme(false), 200)}
            className="flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)] sm:px-2 sm:text-sm xl:px-3"
            aria-label={t.theme}
            title={t.theme}
            aria-expanded={showTheme}
            aria-haspopup="true"
          >
            {isHydrated ? <ThemeIcon theme={resolvedTheme} /> : null}
            <svg className="h-3 w-3 hidden xl:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {showTheme && (
            <div
              className="dropdown-menu absolute right-0 top-full z-50 mt-1 w-36 rounded-lg border border-[var(--ui-border)] py-1 shadow-lg"
              role="menu"
            >
              <button
                onClick={() => {
                  setTheme('light');
                  setShowTheme(false);
                }}
                className={`w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2 ${
                  theme === 'light' ? 'font-semibold' : ''
                }`}
                role="menuitem"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
                {t.themeLight}
              </button>
              <button
                onClick={() => {
                  setTheme('dark');
                  setShowTheme(false);
                }}
                className={`w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2 ${
                  theme === 'dark' ? 'font-semibold' : ''
                }`}
                role="menuitem"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
                {t.themeDark}
              </button>
              <button
                onClick={() => {
                  setTheme('system');
                  setShowTheme(false);
                }}
                className={`w-full px-4 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] flex items-center gap-2 ${
                  theme === 'system' ? 'font-semibold' : ''
                }`}
                role="menuitem"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                {t.themeSystem}
              </button>
            </div>
          )}
        </div>

        {/* Slide mode button - only show when content has slides */}
        {isHydrated && hasSlides && (
          <button
            onClick={onSlideMode}
            className="hidden items-center gap-1 whitespace-nowrap rounded px-1.5 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)] sm:px-2 sm:text-sm sm:flex xl:px-3"
            aria-label={t.presentationMode}
            title={t.presentationMode}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5l7 5-7 5V5z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h18v14H3z" />
            </svg>
            <span className="hidden xl:inline">{t.slides}</span>
          </button>
        )}

        {/* Style: secondary. Print is the one primary action in the bar. */}
        <button
          onClick={onStylePanelToggle}
          className={`ml-0.5 flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1.5 text-xs font-medium sm:text-sm lg:px-3 ${
            isStylePanelOpen
              ? 'border-[var(--printmd-link-color,#2563eb)] bg-[var(--ui-bg-hover)]'
              : 'border-[var(--ui-border)] hover:bg-[var(--ui-bg-hover)]'
          }`}
          aria-label={t.styleSettings}
          aria-pressed={isStylePanelOpen}
          title={`${t.styleSettings} (⌘⇧S)`}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
          </svg>
          <span className="hidden lg:inline">{t.style}</span>
        </button>
        {/* Export PDF: secondary next to Print. Below lg it is the only way to
            print, so it keeps the primary look there. */}
        <button
          onClick={onPrintClick}
          className="ml-0.5 flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-transparent bg-blue-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-blue-700 sm:px-3 sm:text-sm lg:border-[var(--ui-border)] lg:bg-transparent lg:text-inherit lg:hover:bg-[var(--ui-bg-hover)]"
          // The visible label is the accessible name, so voice control users
          // can say what they see; the tooltip carries the longer description.
          aria-label={t.exportPdf}
          title={`${t.printOrPdf} (⌘P)`}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          <span className="hidden sm:inline">{t.exportPdf}</span>
        </button>
        {/* Print: the primary action, last in the bar. */}
        <button
          onClick={onDirectPrintClick}
          className="ml-1 hidden items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-2 py-1.5 text-sm font-medium text-white hover:bg-blue-700 lg:flex xl:px-3"
          aria-label={t.print}
          title={t.printNow}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          {/* The bar is full at narrower widths: icon only below xl, and not
              shown below lg, where Export PDF still prints from the preview. */}
          <span className="hidden xl:inline">{t.print}</span>
        </button>
      </div>
    </header>
  );
});

function ShortcutItem({ keys, description }: { keys: string; description: string }) {
  return (
    <div className="flex items-center justify-between">
      <span>{description}</span>
      <kbd className="rounded bg-[var(--ui-bg-hover)] px-1.5 py-0.5 text-xs font-mono">
        {keys}
      </kbd>
    </div>
  );
}

export default Header;
