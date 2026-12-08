import { useState, useEffect, useMemo } from 'react';
import { createDragDropHandler } from '@/lib/file';
import { useFileOpener } from './useFileOpener';
import { toast } from 'sonner';
import { insertLocalImages } from '@/lib/images/insertImages';
import { useAppStrings } from '@/lib/i18n/appStrings';

export function useDragDrop() {
  const [isDragging, setIsDragging] = useState(false);
  const { openFile, openFileInfo, reportFileError, importFolders } = useFileOpener();
  const imageSaveFailed = useAppStrings().toast.imageSaveFailed;

  const dragDropHandlers = useMemo(() => createDragDropHandler({
    onDragEnter: () => setIsDragging(true),
    onDragLeave: () => setIsDragging(false),
    onDrop: openFileInfo,
    onFolderDrop: (tree) => void importFolders(tree),
    onError: reportFileError,
    onZipDrop: (file) => void openFile(file),
    onImageDrop: (files) => void insertLocalImages(files, () => toast.error(imageSaveFailed)),
  }), [openFile, openFileInfo, reportFileError, importFolders, imageSaveFailed]);

  useEffect(() => {
    const handleDragEnter = (e: DragEvent) => dragDropHandlers.handleDragEnter(e);
    const handleDragLeave = (e: DragEvent) => dragDropHandlers.handleDragLeave(e);
    const handleDragOver = (e: DragEvent) => dragDropHandlers.handleDragOver(e);
    const handleDrop = (e: DragEvent) => dragDropHandlers.handleDrop(e);

    document.addEventListener('dragenter', handleDragEnter);
    document.addEventListener('dragleave', handleDragLeave);
    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('drop', handleDrop);

    return () => {
      document.removeEventListener('dragenter', handleDragEnter);
      document.removeEventListener('dragleave', handleDragLeave);
      document.removeEventListener('dragover', handleDragOver);
      document.removeEventListener('drop', handleDrop);
    };
  }, [dragDropHandlers]);

  return { isDragging };
}
