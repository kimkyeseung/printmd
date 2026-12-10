/**
 * Lets code outside the editor reach the editor on screen: the page-wide drop
 * handler inserts text at its cursor, and the preview moves its cursor to the
 * source of what was double-clicked. The mounted editor registers itself;
 * when none is mounted (preview-only view) callers fall back to editing the
 * tab, or to editing inline in the preview.
 */
type Inserter = (text: string) => void;

/** A place in the Markdown source: 0-based line, column within it, and a span to select. */
export interface SourceSpot {
  line: number;
  column: number;
  length: number;
}

type Revealer = (spot: SourceSpot) => void;

let inserter: Inserter | null = null;
let revealer: Revealer | null = null;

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

/** Register the mounted editor's reveal action; returns the unregister function. */
export function registerEditorRevealer(fn: Revealer): () => void {
  revealer = fn;
  return () => {
    if (revealer === fn) revealer = null;
  };
}

/** Whether an editor is on screen to reveal a spot in. */
export function canRevealInEditor(): boolean {
  return revealer !== null;
}

/**
 * Scroll the editor to a spot, select it and focus the editor; false when no
 * editor is mounted.
 */
export function revealInEditor(spot: SourceSpot): boolean {
  if (!revealer) return false;
  revealer(spot);
  return true;
}
