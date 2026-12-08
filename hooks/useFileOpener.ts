import { useCallback } from 'react';
import { toast } from 'sonner';
import { format, useAppStrings, type AppStrings } from '@/lib/i18n/appStrings';
import {
  fileTitle, filesWithDirs, imageFinder, importDroppedTree, isSupportedFile, isZipFile, readFile,
  UnsupportedFileError, type DroppedTree, type FileInfo,
} from '@/lib/file';
import { saveLocalImage } from '@/lib/images/localImages';
import { relinkImages } from '@/lib/images/relinkImages';
import type { HwpErrorCode } from '@/lib/import';
import { useDocumentsStore, useStyleStore, useTabsStore, useUIStore } from '@/stores';

/** What to tell the user when a file can't be opened. */
function errorMessage(error: Error, text: AppStrings): string {
  if (error instanceof UnsupportedFileError) return text.toast.unsupportedFile;
  if (error.name === 'DocumentFileError') return text.toast.notPrintmdFile;
  // Checked by name: importing the error classes would pull the lazily
  // loaded converters into this chunk.
  if (error.name === 'HwpxError') return text.toast.hwpxFailed;
  if (error.name === 'HwpError') {
    const code = (error as Error & { code: HwpErrorCode }).code;
    if (code === 'encrypted') return text.toast.hwpEncrypted;
    if (code === 'distribution') return text.toast.hwpDistribution;
    if (code === 'old-version') return text.toast.hwpOldVersion;
    return text.toast.hwpFailed;
  }
  return text.toast.fileOpenFailed;
}

/**
 * Open files from the picker or a drop in a new tab, with the toasts that
 * explain conversions and failures.
 */
export function useFileOpener() {
  const addTab = useTabsStore((state) => state.addTab);
  const text = useAppStrings();

  const openFileInfo = useCallback((file: FileInfo) => {
    addTab({ content: file.content, title: file.title ?? fileTitle(file.name) });
    if (file.styles) {
      // A printmd file brings the look it was made with. Styles are global,
      // so this replaces the current ones; the style panel's undo reverts it.
      useStyleStore.getState().applyStyleSnapshot(file.styles);
      toast.success(text.toast.printmdFileOpened);
    } else if (file.convertedFrom) {
      if (file.skippedImages) {
        toast.success(format(text.toast.hangulConvertedSkippedImages, { count: String(file.skippedImages) }));
      } else {
        toast.success(text.toast.hangulConverted);
      }
    }
  }, [addTab, text]);

  const reportFileError = useCallback((error: Error) => {
    console.error('File open error:', error);
    toast.error(errorMessage(error, text));
  }, [text]);

  /**
   * Add dropped folders to the document sidebar with their structure, then
   * open the sidebar so the new folders can be seen.
   */
  const importFolders = useCallback(async (tree: Promise<DroppedTree>) => {
    try {
      const { createFolder, saveDocument } = useDocumentsStore.getState();
      const result = await importDroppedTree(await tree, { createFolder, saveDocument }, readFile, saveLocalImage);
      if (result.documents === 0) {
        if (result.failed > 0) {
          toast.error(format(text.toast.folderImportFailedFiles, { count: String(result.failed) }));
        } else {
          toast.error(text.toast.folderNoDocuments);
        }
        return;
      }
      let message = format(text.toast.folderImported, {
        folders: String(result.folders),
        documents: String(result.documents),
      });
      if (result.failed > 0) {
        message += ' ' + format(text.toast.folderImportFailedFiles, { count: String(result.failed) });
      }
      toast.success(message);
      useUIStore.getState().openSidebar();
    } catch (error) {
      console.error('Folder import error:', error);
      toast.error(text.toast.folderReadFailed);
    }
  }, [text]);

  /**
   * Open a zip of documents. One document opens in a tab, like the zip the
   * editor downloads for a document with images; more are added to the
   * sidebar like a dropped folder. Images in the zip come along either way.
   */
  const openZip = useCallback(async (file: File): Promise<boolean> => {
    let tree: DroppedTree;
    try {
      // Loaded on demand so the unzipper stays out of the editor's first load.
      const { readZip } = await import('@/lib/file/zipImport');
      tree = await readZip(file);
    } catch (error) {
      console.error('Zip open error:', error);
      const tooLarge = error instanceof Error && error.name === 'ZipTooLargeError';
      toast.error(tooLarge ? text.toast.zipTooLarge : text.toast.zipReadFailed);
      return false;
    }

    const documents = filesWithDirs(tree).filter(({ file: f }) => isSupportedFile(f));
    if (documents.length === 0) {
      toast.error(text.toast.zipNoDocuments);
      return false;
    }
    if (documents.length > 1) {
      await importFolders(Promise.resolve(tree));
      return true;
    }
    const [{ dir, file: document }] = documents;
    try {
      const info = await readFile(document);
      const content = await relinkImages(info.content, dir, imageFinder(tree), saveLocalImage);
      openFileInfo({ ...info, content });
      return true;
    } catch (error) {
      reportFileError(error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }, [importFolders, openFileInfo, reportFileError, text]);

  /** Open a file in a new tab; resolves to whether it opened. */
  const openFile = useCallback(async (file: File): Promise<boolean> => {
    if (isZipFile(file)) return openZip(file);
    try {
      openFileInfo(await readFile(file));
      return true;
    } catch (error) {
      reportFileError(error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }, [openFileInfo, reportFileError, openZip]);

  return { openFile, openFileInfo, reportFileError, importFolders };
}
