/**
 * Version history and document comparison.
 *
 * Saving a document overwrites it, as before. A version is a snapshot the
 * user chose to keep — when asked after saving, from the save menu or from
 * the history panel. Versions form a tree (each points at the one it
 * continues from), so going back to an old version never loses the later
 * ones: editing from there and keeping a new version starts a branch.
 */

/**
 * Why a version exists.
 * - manual: the user kept it (the prompt after saving, the menu, the panel,
 *   or the "always keep a version" setting).
 * - first-save: a new document's first save, kept without asking so every
 *   document has a starting point to compare against.
 * - before-checkout: unkept changes saved on the way to another version.
 */
export type VersionReason = 'manual' | 'first-save' | 'before-checkout';

/** A version's metadata. The text itself is stored apart (see lib/history/versions.ts). */
export interface VersionMeta {
  id: string;
  documentId: string;
  /** The version this one continues from; null for a document's first version. */
  parentId: string | null;
  /** v1, v2, … numbered per document in the order they were kept. */
  seq: number;
  createdAt: number;
  /** The document's name at the time. */
  title: string;
  label?: string;
  reason: VersionReason;
  /** First 32 hex digits of the text's SHA-256. */
  hash: string;
  /** Length of the text, in UTF-16 code units. */
  size: number;
  /** Lines added and removed since the parent; null without a parent. */
  stats: DiffStats | null;
}

export interface DiffStats {
  added: number;
  removed: number;
}

/** One side of a comparison. */
export type CompareSource =
  /**
   * What an open tab holds right now, saved or not. `documentId` is the
   * tab's document, so closing the tab can fall back to the saved text.
   */
  | { kind: 'working'; tabId: string; documentId?: string }
  /** A document's saved text. */
  | { kind: 'document'; documentId: string }
  | { kind: 'version'; documentId: string; versionId: string };

/** Side by side, one column, or the "after" document as it looks with the changes marked. */
export type CompareMode = 'split' | 'unified' | 'rendered';

export type DiffGranularity = 'word' | 'char';

export interface CompareOptions {
  /** Fold runs of unchanged lines. */
  collapse: boolean;
  /** What is highlighted inside a changed line. */
  granularity: DiffGranularity;
  ignoreWhitespace: boolean;
}

export interface CompareTabState {
  /** The "before" side; null until chosen. */
  left: CompareSource | null;
  /** The "after" side; null until chosen. */
  right: CompareSource | null;
  mode: CompareMode;
  options: CompareOptions;
}

/** What happens after saving a document whose text differs from its latest version. */
export type SaveVersionPromptSetting = 'ask' | 'always' | 'never';

export const DEFAULT_COMPARE_OPTIONS: CompareOptions = {
  collapse: true,
  granularity: 'word',
  ignoreWhitespace: false,
};
