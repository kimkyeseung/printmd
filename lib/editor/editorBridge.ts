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

export interface RevealOptions {
  /** Move focus to the editor; default true. False keeps it where it is (the find panel). */
  focus?: boolean;
}

type Revealer = (spot: SourceSpot, options?: RevealOptions) => void;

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
export function revealInEditor(spot: SourceSpot, options?: RevealOptions): boolean {
  if (!revealer) return false;
  revealer(spot, options);
  return true;
}

/*
 * A reveal waiting for a document to be on screen. Opening a find result may
 * switch tabs first, and the editor (or the preview, when there is no editor)
 * takes the new text on its next render. So the request names the text it is
 * for, and whoever shows that text takes it once it does, rather than anyone
 * guessing with a timer when the switch is done.
 */
interface PendingReveal {
  content: string;
  spot: SourceSpot;
  options: RevealOptions;
  at: number;
}

/** A request not taken by then is dropped, so it can't fire on a later, unrelated switch. */
const PENDING_REVEAL_MS = 3000;

let pendingReveal: PendingReveal | null = null;
const revealListeners = new Set<() => void>();

/** Reveal `spot` once `content` is what the editor or preview shows. */
export function requestReveal(content: string, spot: SourceSpot, options: RevealOptions = {}): void {
  pendingReveal = { content, spot, options, at: Date.now() };
  for (const listener of revealListeners) listener();
}

/** Whether a reveal is waiting; cheap, for checking before reading a whole document. */
export function hasPendingReveal(): boolean {
  if (pendingReveal && Date.now() - pendingReveal.at > PENDING_REVEAL_MS) pendingReveal = null;
  return pendingReveal !== null;
}

/** Take the waiting reveal if it is for `content`. */
export function takeReveal(content: string): { spot: SourceSpot; options: RevealOptions } | null {
  if (!hasPendingReveal() || pendingReveal!.content !== content) return null;
  const { spot, options } = pendingReveal!;
  pendingReveal = null;
  return { spot, options };
}

/** Hear about new reveal requests; returns the unsubscribe function. */
export function onRevealRequest(listener: () => void): () => void {
  revealListeners.add(listener);
  return () => {
    revealListeners.delete(listener);
  };
}
