'use client';

import { useCallback, useMemo, useRef, useState, useEffect, type ChangeEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStyleStore, useUIStore, usePrintStore, useHistoryStore, useTabsStore } from '@/stores';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { IMPORTABLE_FILE_TYPES, treeFromFileList } from '@/lib/file';
import { startCompare, requestSaveAsVersion, dismissPrompt, confirmCheckout } from '@/lib/history/actions';
import { toastUnchanged } from '@/components/history/toasts';
import { VersionViewBanner } from '@/components/history/VersionViewBanner';
import { Header } from '@/components/layout/Header';
import { SplitPane } from '@/components/layout/SplitPane';
import { TabBar } from '@/components/layout/TabBar';
import { EditorPanel } from '@/components/editor/EditorPanel';
import { PreviewPanel } from '@/components/preview/PreviewPanel';
import dynamic from 'next/dynamic';
import { useExtensionReceiver, useKeyboardShortcuts, useFullscreen, useEditorOrchestrator, useDragDrop, useFileOpener, useSharedPreset, useSlideMode } from '@/hooks';
import { useIsNarrow } from '@/hooks/useIsNarrow';
import { buildDocumentShareUrl } from '@/lib/share/documentUrl';
import { toast } from 'sonner';
import { DragDropOverlay } from './DragDropOverlay';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { takeReloadNotice, withChunkReload } from '@/lib/chunkReload';
import { FeedbackLink } from '@/components/layout/FeedbackLink';
import { CustomFontLoader } from '@/components/style/CustomFontLoader';
import { DocumentSidebar } from '@/components/sidebar/DocumentSidebar';
import { openFindFromShortcut } from '@/lib/search/findShortcut';
import '@/styles/editor.css';
import '@/styles/preview.css';
import '@/styles/print.css';
import '@/styles/diff.css';

/** Resizable wrapper for the style panel (right side) */
function StylePanelResizer({
  width,
  onWidthChange,
  children,
}: {
  width: number;
  onWidthChange: (w: number) => void;
  children: React.ReactNode;
}) {
  const isDragging = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current || !containerRef.current) return;
      // Use the flex parent's right edge (excludes ad sidebar etc.)
      const flexParent = containerRef.current.closest('.flex.h-full.w-full');
      const rightEdge = flexParent?.getBoundingClientRect().right ?? window.innerWidth;
      const newWidth = rightEdge - e.clientX;
      onWidthChange(newWidth);
    };
    const handleMouseUp = () => {
      isDragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [onWidthChange]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, []);

  return (
    <div ref={containerRef} className="flex h-full shrink-0" style={{ width }}>
      {/* Drag handle */}
      <div
        className="relative h-full w-1 cursor-col-resize bg-[var(--ui-border)] hover:bg-[var(--printmd-link-color)] active:bg-[var(--printmd-link-color)]"
        onMouseDown={handleMouseDown}
      >
        <div className="absolute inset-y-0 -left-1 -right-1" />
      </div>
      {/* Panel content */}
      <div className="flex-1 min-w-0 overflow-hidden">
        {children}
      </div>
    </div>
  );
}

const loadStylePanel = () => import('@/components/style/StylePanel');
const loadPrintPreview = () => import('@/components/print/PrintPreview');
const loadDirectPrint = () => import('@/components/print/DirectPrint');
const loadSaveDialog = () => import('@/components/save/SaveDialog');
const loadLoadDialog = () => import('@/components/save/LoadDialog');

/** Stand-in while the style panel chunk loads, so the column isn't blank. */
function StylePanelSkeleton() {
  return (
    <div className="flex h-full w-full flex-col md:w-[360px]" aria-busy="true">
      <div className="h-[60px] border-b border-[var(--ui-border)]" />
      <div className="h-12 border-b border-[var(--ui-border)]" />
      <div className="space-y-3 p-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-9 animate-pulse rounded bg-[var(--ui-bg-hover)]" />
        ))}
      </div>
    </div>
  );
}

// Every lazy chunk goes through withChunkReload: in a tab left open across a
// deployment, the old chunks are gone and loading one would crash the page.
const StylePanel = dynamic(withChunkReload(loadStylePanel), {
  ssr: false,
  loading: StylePanelSkeleton,
});
const PrintPreview = dynamic(withChunkReload(loadPrintPreview), { ssr: false });
const DirectPrint = dynamic(withChunkReload(loadDirectPrint), { ssr: false });
const SaveDialog = dynamic(withChunkReload(loadSaveDialog), { ssr: false });
const LoadDialog = dynamic(withChunkReload(loadLoadDialog), { ssr: false });
const AdKakaoBanner = dynamic(
  withChunkReload(() => import('@/components/adsense/AdKakaoBanner').then((m) => m.AdKakaoBanner)),
  { ssr: false },
);
const AdKakaoMobile = dynamic(
  withChunkReload(() => import('@/components/adsense/AdKakaoMobile').then((m) => m.AdKakaoMobile)),
  { ssr: false },
);
const AdKakaoSidebar = dynamic(
  withChunkReload(() => import('@/components/adsense/AdKakaoSidebar').then((m) => m.AdKakaoSidebar)),
  { ssr: false },
);
const ExtensionBanner = dynamic(
  withChunkReload(() =>
    import('@/components/extension/ExtensionBanner').then((m) => m.ExtensionBanner),
  ),
  { ssr: false },
);
const SlideView = dynamic(withChunkReload(() => import('@/components/preview/SlideView')), {
  ssr: false,
});
const HistoryPanel = dynamic(withChunkReload(() => import('@/components/history/HistoryPanel')), {
  ssr: false,
});
const CheckoutDialog = dynamic(withChunkReload(() => import('@/components/history/CheckoutDialog')), {
  ssr: false,
});
const SaveVersionDialog = dynamic(withChunkReload(() => import('@/components/history/SaveVersionDialog')), {
  ssr: false,
});
const CompareView = dynamic(withChunkReload(() => import('@/components/compare/CompareView')), {
  ssr: false,
});

export default function HomeClient() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [isLoadDialogOpen, setIsLoadDialogOpen] = useState(false);
  const text = useAppStrings();
  // Ad slots reserve their space up front so a served ad doesn't shift the
  // editor; a slot that won't fill (no inventory, ad blocker) collapses.
  const [unfilledAds, setUnfilledAds] = useState({ banner: false, sidebar: false, mobile: false });
  const onBannerNoFill = useCallback(() => setUnfilledAds((s) => ({ ...s, banner: true })), []);
  const onSidebarNoFill = useCallback(() => setUnfilledAds((s) => ({ ...s, sidebar: true })), []);
  const onMobileNoFill = useCallback(() => setUnfilledAds((s) => ({ ...s, mobile: true })), []);

  // Custom hooks
  useExtensionReceiver();
  useSharedPreset();
  const { toggleFullscreen } = useFullscreen();
  const { isDragging } = useDragDrop();
  const { importFolders } = useFileOpener();
  const {
    displayContent,
    sourceUrl,
    currentDocumentId,
    handleContentChange,
    handleSave,
    handleSaveComplete,
    handleLoadFromDialog,
    handleFileChange,
    handleDownloadMd,
    handleDownloadPrintmdFile,
    handleNewTab,
  } = useEditorOrchestrator();
  const slideMode = useSlideMode(displayContent || '');

  // Store selectors
  const globalStyles = useStyleStore(useShallow((state) => state.globalStyles));
  const viewMode = useUIStore((state) => state.viewMode);
  const setViewMode = useUIStore((state) => state.setViewMode);
  const isStylePanelOpen = useUIStore((state) => state.isStylePanelOpen);
  // The style panel always pairs with the preview, whatever mode was active
  // before it opened, so that's the tab the header should show as selected.
  const shownViewMode = isStylePanelOpen ? 'preview' : viewMode;
  const toggleStylePanel = useUIStore((state) => state.toggleStylePanel);
  const closeStylePanel = useUIStore((state) => state.closeStylePanel);
  const editorWidth = useUIStore((state) => state.editorWidth);
  const setEditorWidth = useUIStore((state) => state.setEditorWidth);
  const stylePanelWidth = useUIStore((state) => state.stylePanelWidth);
  const setStylePanelWidth = useUIStore((state) => state.setStylePanelWidth);
  const isPrintPreviewOpen = usePrintStore((state) => state.isPreviewOpen);
  const openPrintPreview = usePrintStore((state) => state.openPreview);
  const closePrintPreview = usePrintStore((state) => state.closePreview);
  const directPrintRequest = usePrintStore((state) => state.directPrintRequest);
  const printDirectly = usePrintStore((state) => state.printDirectly);
  const finishDirectPrint = usePrintStore((state) => state.finishDirectPrint);
  const historyText = useHistoryStrings();
  const isHistoryPanelOpen = useUIStore((state) => state.isHistoryPanelOpen);
  const isNarrow = useIsNarrow();
  const toggleHistoryPanel = useUIStore((state) => state.toggleHistoryPanel);
  const closeHistoryPanel = useUIStore((state) => state.closeHistoryPanel);
  const viewing = useHistoryStore((state) => state.viewing);
  const hasPrompt = useHistoryStore((state) => state.prompt !== null);
  const hasPendingCheckout = useHistoryStore((state) => state.pendingCheckout !== null);
  const hasVersionDialog = useHistoryStore((state) => state.versionDialog !== null);
  const activeCompareTabId = useTabsStore((state) => {
    const active = state.tabs.find((t) => t.id === state.activeTabId);
    return active?.compare ? active.id : null;
  });

  // Viewing a version and picking two belong to the panel: they end with it.
  useEffect(() => {
    if (isHistoryPanelOpen) return;
    const history = useHistoryStore.getState();
    if (history.viewing) history.setViewing(null);
    if (history.selecting) history.setSelecting(false);
  }, [isHistoryPanelOpen]);

  // On mobile, switch from split to editor view
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 768px)');
    if (mql.matches && viewMode === 'split') {
      setViewMode('editor');
    }
    const handler = (e: MediaQueryListEvent) => {
      if (e.matches && viewMode === 'split') {
        setViewMode('editor');
      }
    };
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch the panels and dialogs once the page is idle, so opening them later
  // doesn't wait on the network — or fail, if a deployment has replaced this
  // tab's chunks by then. A failed preload is retried when the panel opens.
  useEffect(() => {
    const preload = () => {
      for (const load of [loadStylePanel, loadPrintPreview, loadDirectPrint, loadSaveDialog, loadLoadDialog]) {
        load().catch(() => {});
      }
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preload, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(preload, 2000);
    return () => clearTimeout(timer);
  }, []);

  // withChunkReload reloaded the page for a new deployment instead of opening
  // what the user asked for: say why, so they know to ask again.
  useEffect(() => {
    if (takeReloadNotice()) {
      toast.info(text.toast.reloadedForUpdate, {
        description: text.toast.reloadedForUpdateHint,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Action handlers
  const handlePrint = useCallback(() => openPrintPreview(), [openPrintPreview]);

  const handleSaveClick = useCallback(() => {
    const saved = handleSave();
    if (!saved) setIsSaveDialogOpen(true);
  }, [handleSave]);

  const handleSaveAs = useCallback(() => setIsSaveDialogOpen(true), []);

  const handleSaveAsVersion = useCallback(async () => {
    const tabId = useTabsStore.getState().activeTabId;
    if (!tabId) return;
    const result = await requestSaveAsVersion(tabId);
    if (result === 'needs-document') setIsSaveDialogOpen(true);
    else if (typeof result === 'object') toastUnchanged(historyText, result.headSeq);
  }, [historyText]);

  // A tab that isn't a saved document has no history yet: say so, with a way to save it.
  const handleHistoryClick = useCallback(() => {
    const { tabs, activeTabId } = useTabsStore.getState();
    const active = tabs.find((t) => t.id === activeTabId);
    if (isHistoryPanelOpen || active?.documentId) {
      toggleHistoryPanel();
      return;
    }
    toast.info(historyText.history.notADocument, {
      action: active && !active.compare
        ? { label: text.header.save, onClick: () => setIsSaveDialogOpen(true) }
        : undefined,
    });
  }, [isHistoryPanelOpen, toggleHistoryPanel, historyText, text]);

  // Starts from the tab being edited; the other side is picked in the comparison tab.
  const handleCompareClick = useCallback(() => {
    startCompare();
  }, []);
  const handleLoad = useCallback(() => setIsLoadDialogOpen(true), []);
  const handleOpenFile = useCallback(() => fileInputRef.current?.click(), []);
  const handleOpenFolder = useCallback(() => folderInputRef.current?.click(), []);
  const handleFolderChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    // Reset so picking the same folder again still fires a change.
    e.target.value = '';
    if (files.length > 0) void importFolders(Promise.resolve(treeFromFileList(files)));
  }, [importFolders]);
  const handleDownloadPdf = useCallback(() => openPrintPreview(), [openPrintPreview]);

  // Toasts here go through sonner's app-wide Toaster: the `showToast` stack
  // only renders inside the style panel, so on this screen it shows nothing.
  const handleShare = useCallback(async () => {
    const content = displayContent || '';
    const result = await buildDocumentShareUrl(content);

    if ('error' in result) {
      if (result.error === 'empty') {
        toast.info(text.toast.nothingToShare);
      } else if (result.error === 'too_large') {
        // Too long for a link: offer the document as a file instead, plain
        // Markdown or a printmd file that keeps the styles.
        toast.error(text.toast.tooLargeToShare, {
          description: text.toast.tooLargeToShareHint,
          duration: 10000,
          action: { label: text.toast.downloadMarkdownFile, onClick: handleDownloadMd },
          cancel: { label: text.toast.downloadPrintmdFile, onClick: handleDownloadPrintmdFile },
          // Two buttons beside the text squeeze it into a narrow column, so
          // wrap them onto a row of their own, right-aligned under it.
          style: { flexWrap: 'wrap', rowGap: 10 },
          classNames: { content: 'basis-[calc(100%-30px)]' },
          actionButtonStyle: { marginLeft: 8 },
        });
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(result.url);
      toast.success(text.toast.shareLinkCopied);
    } catch {
      toast.error(text.toast.shareLinkFailed);
    }
  }, [displayContent, text, handleDownloadMd, handleDownloadPrintmdFile]);

  // Keyboard shortcuts
  const handleEscape = useCallback(() => {
    if (hasPrompt) dismissPrompt();
    else if (hasPendingCheckout) void confirmCheckout('cancel');
    else if (hasVersionDialog) useHistoryStore.getState().setVersionDialog(null);
    else if (viewing) useHistoryStore.getState().setViewing(null);
    else if (isSaveDialogOpen) setIsSaveDialogOpen(false);
    else if (isLoadDialogOpen) setIsLoadDialogOpen(false);
    else if (isPrintPreviewOpen) closePrintPreview();
    else if (isHistoryPanelOpen) closeHistoryPanel();
    else if (isStylePanelOpen) closeStylePanel();
  }, [
    hasPrompt, hasPendingCheckout, hasVersionDialog, viewing,
    isSaveDialogOpen, isLoadDialogOpen, isPrintPreviewOpen, isHistoryPanelOpen, isStylePanelOpen,
    closePrintPreview, closeHistoryPanel, closeStylePanel,
  ]);

  useKeyboardShortcuts({
    onSave: handleSaveClick,
    onPrint: handlePrint,
    onToggleStylePanel: toggleStylePanel,
    onToggleFullscreen: toggleFullscreen,
    onEscape: handleEscape,
    onNewTab: handleNewTab,
    onToggleHistoryPanel: handleHistoryClick,
    onFind: openFindFromShortcut,
  });

  // Preview element used in both normal and style-panel modes
  const previewElement = useMemo(
    () => <PreviewPanel markdown={displayContent} styles={globalStyles} sourceUrl={sourceUrl} />,
    [displayContent, globalStyles, sourceUrl],
  );

  // Render content based on view mode and style panel state
  const renderedContent = useMemo(() => {
    // A comparison tab has no text of its own: it fills the space by itself.
    if (activeCompareTabId) return <CompareView tabId={activeCompareTabId} />;

    if (isStylePanelOpen) {
      // Style panel open — flex layout: Preview(left) + StylePanel(right)
      return (
        <div className="flex h-full w-full">
          <div className="hidden md:flex flex-1 min-w-0 overflow-hidden">
            {previewElement}
          </div>
          {/* Mobile: full width overlay */}
          <div className="flex md:hidden h-full w-full">
            <StylePanel onClose={closeStylePanel} />
          </div>
          {/* Desktop: resizable sidebar */}
          <div className="hidden md:flex">
            <StylePanelResizer
              width={stylePanelWidth}
              onWidthChange={setStylePanelWidth}
            >
              <StylePanel onClose={closeStylePanel} />
            </StylePanelResizer>
          </div>
        </div>
      );
    }

    let mainView: React.ReactNode;
    if (viewMode === 'editor') {
      mainView = <EditorPanel value={displayContent} onChange={handleContentChange} />;
    } else if (viewMode === 'preview') {
      mainView = previewElement;
    } else {
      mainView = (
        <SplitPane
          defaultLeftWidth={editorWidth}
          onWidthChange={setEditorWidth}
          left={<EditorPanel value={displayContent} onChange={handleContentChange} />}
          right={previewElement}
        />
      );
    }

    // The history panel goes beside the editor, and a version being viewed
    // (read-only) over it. The editor stays mounted in the same place through
    // both, only hidden, so its cursor, scroll and undo history survive.
    const showViewing = isHistoryPanelOpen && viewing;
    const historyPanel = isHistoryPanelOpen && (
      <HistoryPanel onClose={closeHistoryPanel} onSaveRequest={() => setIsSaveDialogOpen(true)} />
    );
    return (
      <div className="flex h-full w-full">
        <div
          className={`${isHistoryPanelOpen && !viewing ? 'hidden md:flex' : 'flex'} min-w-0 flex-1 overflow-hidden`}
        >
          <div className={showViewing ? 'hidden' : 'h-full w-full'}>{mainView}</div>
          {showViewing && (
            <div className="flex h-full w-full flex-col">
              <VersionViewBanner viewing={viewing} />
              <div className="min-h-0 flex-1">
                <PreviewPanel markdown={viewing.content} styles={globalStyles} readOnly />
              </div>
            </div>
          )}
        </div>
        {/* One panel: covering the screen on a phone (except while viewing a version), beside the editor otherwise */}
        {historyPanel &&
          (isNarrow ? (
            !viewing && <div className="flex h-full w-full">{historyPanel}</div>
          ) : (
            <StylePanelResizer width={stylePanelWidth} onWidthChange={setStylePanelWidth}>
              {historyPanel}
            </StylePanelResizer>
          ))}
      </div>
    );
  }, [
    activeCompareTabId, isStylePanelOpen, isHistoryPanelOpen, viewing, viewMode, displayContent, globalStyles,
    handleContentChange, previewElement, editorWidth, setEditorWidth, stylePanelWidth, setStylePanelWidth,
    closeStylePanel, closeHistoryPanel, isNarrow,
  ]);

  return (
    <div className={`flex h-dvh max-h-dvh flex-col overflow-hidden md:pb-0 ${unfilledAds.mobile ? '' : 'pb-[50px]'}`}>
      <a href="#main-content" className="skip-link">{text.shell.skipToContent}</a>

      <input
        ref={fileInputRef}
        type="file"
        accept={IMPORTABLE_FILE_TYPES}
        className="hidden"
        onChange={handleFileChange}
        aria-label={text.shell.chooseFile}
      />
      <input
        ref={(el) => {
          folderInputRef.current = el;
          // Not in React's input props: picks a whole folder, files listed flat.
          if (el) el.webkitdirectory = true;
        }}
        type="file"
        multiple
        className="hidden"
        onChange={handleFolderChange}
        aria-label={text.shell.chooseFolder}
      />

      <Header
        viewMode={shownViewMode}
        onViewModeChange={(mode) => {
          if (mode !== 'preview' && isStylePanelOpen) closeStylePanel();
          setViewMode(mode);
        }}
        onStylePanelToggle={toggleStylePanel}
        onPrintClick={handlePrint}
        onDirectPrintClick={printDirectly}
        onSaveClick={handleSaveClick}
        onSaveAsClick={handleSaveAs}
        onLoadClick={handleLoad}
        onOpenFileClick={handleOpenFile}
        onOpenFolderClick={handleOpenFolder}
        onDownloadMd={handleDownloadMd}
        onDownloadPdf={handleDownloadPdf}
        onShareClick={handleShare}
        onSlideMode={slideMode.toggleSlideMode}
        onSaveAsVersionClick={handleSaveAsVersion}
        onHistoryClick={handleHistoryClick}
        onCompareClick={handleCompareClick}
        isHistoryPanelOpen={isHistoryPanelOpen}
        isStylePanelOpen={isStylePanelOpen}
        hasCurrentDocument={!!currentDocumentId}
        hasSlides={slideMode.hasSlides}
      />

      <TabBar />

      <ExtensionBanner />

      {!unfilledAds.banner && (
        <div className="hidden md:block border-b border-[var(--ui-border)] h-[90px] shrink-0 overflow-hidden">
          <AdKakaoBanner
            className="h-[90px] max-w-[728px] mx-auto flex items-center justify-center"
            onNoFill={onBannerNoFill}
          />
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <DocumentSidebar />
        <main id="main-content" className="relative flex-1 overflow-hidden" role="main">
          {/* Target of the Editor/Split/Preview tabs in Header. */}
          <div
            id="view-panel"
            role="tabpanel"
            aria-labelledby={`view-tab-${shownViewMode}`}
            className="h-full"
          >
            {renderedContent}
          </div>
        </main>
        {/* Hidden (not unmounted) while styling, so the ad isn't reloaded each
            time the panel opens; the style panel gets the width instead. */}
        <aside
          className={`hidden ${isStylePanelOpen || isHistoryPanelOpen ? '' : 'xl:flex'} flex-col w-[160px] shrink-0 border-l border-[var(--ui-border)]`}
        >
          <div className="sticky top-0 flex flex-col items-center">
            {!unfilledAds.sidebar && (
              <AdKakaoSidebar className="w-[160px] h-[600px]" onNoFill={onSidebarNoFill} />
            )}
            <a
              href="https://buymeacoffee.com/kimkyeseung"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex flex-col items-center gap-1 text-xs text-[var(--ui-text-muted)] hover:text-[#FFDD00] transition-colors"
            >
              <span className="text-2xl">☕</span>
              <span>Buy me a coffee</span>
            </a>
            <FeedbackLink
              className="group mt-4 flex w-[136px] flex-col items-center gap-1.5 rounded-xl border border-[var(--ui-border)] px-3 py-3 text-xs text-[var(--ui-text-muted)] transition-all hover:-translate-y-0.5 hover:border-[var(--printmd-link-color,#2563eb)] hover:text-[var(--foreground)] hover:shadow-md"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ui-bg-hover)] text-[var(--ui-text-muted)] transition-colors group-hover:bg-[var(--printmd-link-color,#2563eb)] group-hover:text-white">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </span>
              <span className="font-medium">{text.shell.feedback}</span>
              <span className="text-[10px] leading-tight opacity-80">{text.shell.feedbackHint}</span>
            </FeedbackLink>
          </div>
        </aside>
      </div>

      {isPrintPreviewOpen && <PrintPreview isOpen={isPrintPreviewOpen} onClose={closePrintPreview} content={displayContent} />}
      {directPrintRequest > 0 && (
        <DirectPrint key={directPrintRequest} content={displayContent} onDone={finishDirectPrint} />
      )}
      {isSaveDialogOpen && (
        <SaveDialog
          isOpen={isSaveDialogOpen}
          content={displayContent}
          onClose={() => setIsSaveDialogOpen(false)}
          onSave={handleSaveComplete}
        />
      )}
      {isLoadDialogOpen && (
        <LoadDialog
          isOpen={isLoadDialogOpen}
          onClose={() => setIsLoadDialogOpen(false)}
          onLoad={handleLoadFromDialog}
        />
      )}
      {hasVersionDialog && <SaveVersionDialog />}
      {hasPendingCheckout && <CheckoutDialog />}

      {!unfilledAds.mobile && (
        <div className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-[var(--background)] border-t border-[var(--ui-border)] h-[50px] overflow-hidden">
          <AdKakaoMobile className="h-[50px] flex items-center justify-center" onNoFill={onMobileNoFill} />
        </div>
      )}

      {slideMode.isSlideMode && (
        <SlideView
          slides={slideMode.slides}
          currentSlide={slideMode.currentSlide}
          totalSlides={slideMode.totalSlides}
          styles={globalStyles}
          onNext={slideMode.nextSlide}
          onPrev={slideMode.prevSlide}
          onExit={slideMode.exitSlideMode}
          onGoToSlide={slideMode.goToSlide}
        />
      )}

      {isDragging && <DragDropOverlay />}
      <CustomFontLoader />
    </div>
  );
}
