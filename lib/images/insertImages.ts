import { saveLocalImage, localImageMarkdown } from './localImages';
import { insertIntoEditor } from '@/lib/editor/editorBridge';
import { useTabsStore } from '@/stores';

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/');
}

/**
 * Store image files in this browser and add them to the open document, one
 * per line: at the editor's cursor, or at the end of the document when no
 * editor is on screen. Non-image files are skipped.
 */
export async function insertLocalImages(files: File[], onError: (error: unknown) => void): Promise<void> {
  const images = files.filter(isImageFile);
  if (images.length === 0) return;

  let saved;
  try {
    saved = await Promise.all(images.map(saveLocalImage));
  } catch (error) {
    onError(error);
    return;
  }
  const markdown = saved.map(localImageMarkdown).join('\n\n');

  if (insertIntoEditor(markdown)) return;

  const { getActiveTab, updateTabContent } = useTabsStore.getState();
  const tab = getActiveTab();
  if (!tab) return;
  const sep = tab.content === '' ? '' : tab.content.endsWith('\n') ? '\n' : '\n\n';
  updateTabContent(tab.id, `${tab.content}${sep}${markdown}\n`);
}
