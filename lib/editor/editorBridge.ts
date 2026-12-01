/**
 * Lets code outside the editor (the page-wide drop handler) insert text at the
 * cursor of the editor on screen. The mounted editor registers itself; when
 * none is mounted (preview-only view) callers fall back to editing the tab.
 */
type Inserter = (text: string) => void;

let inserter: Inserter | null = null;

/** Register the mounted editor; returns the unregister function. */
export function registerEditorInserter(fn: Inserter): () => void {
  inserter = fn;
  return () => {
    if (inserter === fn) inserter = null;
  };
}

/** Insert at the editor's cursor; false when no editor is mounted. */
export function insertIntoEditor(text: string): boolean {
  if (!inserter) return false;
  inserter(text);
  return true;
}
