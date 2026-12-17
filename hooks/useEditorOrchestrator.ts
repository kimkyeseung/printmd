import { useCallback, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { format, useAppStrings } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n/config';
import { tabDisplayTitle } from '@/lib/editor/tabTitle';
import { afterSave, createFirstVersion } from '@/lib/history/actions';
import { useEditorStore, useDocumentsStore, useTabsStore, useStyleStore, useUIStore, openNewDocumentTab } from '@/stores';
import { downloadFile } from '@/lib/file';
import { downloadBlob } from '@/lib/file/download';
import { buildMarkdownZip } from '@/lib/images/markdownZip';
import { getLocalImage } from '@/lib/images/localImages';
import { serializeDocumentFile, DOCUMENT_FILE_EXTENSION } from '@/lib/share/documentFile';
import { useFileOpener } from './useFileOpener';
import { DEFAULT_CONTENT } from '@/lib/editor/defaultContent';
import { seedWelcomeFolder } from '@/lib/welcome';

export function useEditorOrchestrator() {
  const params = useParams();
  const locale: Locale = isLocale(params?.locale) ? params.locale : defaultLocale;
  const initRef = useRef(false);
  const text = useAppStrings();
  const historyText = useHistoryStrings();
  const { openFile } = useFileOpener();

  const sourceUrl = useEditorStore((state) => state.sourceUrl);
  const updateDocument = useDocumentsStore((state) => state.updateDocument);
  const getDocument = useDocumentsStore((state) => state.getDocument);

  const tabs = useTabsStore((state) => state.tabs);
  const activeTabId = useTabsStore((state) => state.activeTabId);
  const addTab = useTabsStore((state) => state.addTab);
  const updateTabContent = useTabsStore((state) => state.updateTabContent);
  const markTabSaved = useTabsStore((state) => state.markTabSaved);
  const getActiveTab = useTabsStore((state) => state.getActiveTab);

  const activeTab = getActiveTab();
  const content = activeTab?.content ?? '';
  const currentDocumentId = activeTab?.documentId ?? null;

  const displayContent = content;

  // Initialize: ensure at least one tab exists and restore persisted tabs' content
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    const state = useTabsStore.getState();
    // The first time printmd opens here, the welcome folder joins the sidebar.
    const tourId = seedWelcomeFolder(locale, useDocumentsStore.getState());

    if (state.tabs.length === 0) {
      // No tabs — check for legacy localStorage content, or open the tour
      const searchParams = new URLSearchParams(window.location.search);
      if (!searchParams.get('src')) {
        const saved = localStorage.getItem('printmd-content');
        const tour = !saved && tourId ? getDocument(tourId) : undefined;
        if (tour) {
          addTab({ documentId: tour.id, content: tour.content, title: tour.name });
        } else {
          addTab({ content: saved || DEFAULT_CONTENT[locale], title: 'Untitled' });
        }
        // Clean up legacy storage
        localStorage.removeItem('printmd-content');
      } else {
        addTab();
      }
    } else {
      // Document tabs persist only unsaved edits; the saved content lives in
      // the documents store. Drafts without a document are restored as-is.
      const { tabs: persistedTabs } = state;
      for (const tab of persistedTabs) {
        if (tab.documentId) {
          const doc = getDocument(tab.documentId);
          if (doc) {
            state.restoreTabFromDocument(tab.id, doc.content);
          }
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleContentChange = useCallback((newContent: string) => {
    if (!activeTabId) return;
    updateTabContent(activeTabId, newContent);
  }, [activeTabId, updateTabContent]);

  const handleSave = useCallback(() => {
    if (!activeTab) return false;
    // A comparison tab has nothing of its own to save.
    if (activeTab.compare) return true;
    if (activeTab.documentId) {
      updateDocument(activeTab.documentId, displayContent);
      markTabSaved(activeTab.id);
      // The prompt asking about a new version says "Saved" itself, so the
      // toast waits to hear whether it opens.
      void afterSave(activeTab.id).then((result) => {
        if (result.kind === 'prompted') return;
        if (result.kind === 'kept') {
          toast.success(format(historyText.history.savedAndKept, { seq: String(result.version.seq) }), {
            action: { label: historyText.history.viewHistory, onClick: () => useUIStore.getState().openHistoryPanel() },
          });
          return;
        }
        toast.success(text.toast.saved);
      });
      return true;
    }
    return false; // Need Save As dialog
  }, [activeTab, displayContent, updateDocument, markTabSaved, text, historyText]);

  const handleSaveComplete = useCallback((id: string) => {
    if (!activeTabId) return;
    const doc = getDocument(id);
    markTabSaved(activeTabId, id, doc?.name);
    toast.success(text.toast.saved);
    // A new document starts its history with what was just saved.
    if (doc) void createFirstVersion(id, doc.content);
  }, [activeTabId, markTabSaved, getDocument, text]);

  const handleLoadFromDialog = useCallback((id: string, loadedContent: string) => {
    // Check if this document is already open in a tab
    const state = useTabsStore.getState();
    const existingTab = state.tabs.find((t) => t.documentId === id);
    if (existingTab) {
      useTabsStore.getState().setActiveTab(existingTab.id);
      toast.success(text.toast.documentLoaded);
      return;
    }
    const doc = getDocument(id);
    addTab({ documentId: id, content: loadedContent, title: doc?.name ?? 'Untitled' });
    toast.success(text.toast.documentLoaded);
  }, [addTab, getDocument, text]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void openFile(file);
    e.target.value = '';
  }, [openFile]);

  /** The document as .md, or as a .zip with its images when it has browser-stored ones. */
  const handleDownloadMd = useCallback(async () => {
    const title = (activeTab && tabDisplayTitle(activeTab)) || 'document';
    const zip = await buildMarkdownZip(title, displayContent, getLocalImage);
    if (zip) {
      downloadBlob(title + '.zip', zip as Uint8Array<ArrayBuffer>, 'application/zip');
    } else {
      downloadFile(title + '.md', displayContent, 'text/markdown');
    }
  }, [displayContent, activeTab]);

  /** The document with the current styles, as a printmd file. */
  const handleDownloadPrintmdFile = useCallback(() => {
    const title = (activeTab && tabDisplayTitle(activeTab)) || 'document';
    const { globalStyles, listStyles, headingStyles, elementStyles } = useStyleStore.getState();
    const data = serializeDocumentFile({
      title,
      content: displayContent,
      styles: { globalStyles, listStyles, headingStyles, elementStyles },
    });
    downloadFile(title + DOCUMENT_FILE_EXTENSION, data, 'application/json');
  }, [displayContent, activeTab]);

  const handleNewTab = useCallback(() => {
    openNewDocumentTab();
  }, []);

  return {
    locale,
    content,
    displayContent,
    sourceUrl,
    currentDocumentId,
    activeTabId,
    tabs,
    handleContentChange,
    handleSave,
    handleSaveComplete,
    handleLoadFromDialog,
    handleFileChange,
    handleDownloadMd,
    handleDownloadPrintmdFile,
    handleNewTab,
  };
}
