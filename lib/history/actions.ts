/**
 * The version history flows: what happens after saving, keeping a version,
 * continuing from an older one, deleting a document with its versions.
 *
 * These read and write the stores directly (getState), so components and the
 * editor orchestrator call them as plain functions. They return what
 * happened and leave the toasts to the caller, which has the UI strings.
 */

import type { CompareSource, CompareTabState, DiffStats, VersionMeta, VersionReason } from '@/types/history';
import { countLineChanges } from '@/lib/diff/engine';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import { useUIStore } from '@/stores/uiStore';
import { isHistoryAvailable } from './db';
import { countLaterVersions } from './lineage';
import {
  countVersions,
  createVersion,
  deleteDocumentHistory,
  getVersion,
  getVersionContent,
  labelVersion,
} from './versions';

export type AfterSaveResult =
  | { kind: 'none' }
  | { kind: 'prompted' }
  | { kind: 'kept'; version: VersionMeta }
  | { kind: 'failed' };

export interface CheckoutResult {
  seq: number;
  /** Versions kept after the one continued from; they stay in the history. */
  laterCount: number;
}

/** The tab a document is being edited in; comparison tabs don't count. */
function documentTab(documentId: string) {
  return useTabsStore.getState().tabs.find((t) => t.documentId === documentId && !t.compare) ?? null;
}

async function headSeq(documentId: string): Promise<number | null> {
  const headId = useDocumentsStore.getState().getDocument(documentId)?.headVersionId;
  if (!headId) return null;
  const cached = useHistoryStore.getState().versions[documentId]?.find((v) => v.id === headId);
  if (cached) return cached.seq;
  return (await getVersion(headId))?.seq ?? null;
}

/** Re-read the version list after a change; failures leave the old list. */
async function refreshVersions(documentId: string): Promise<void> {
  try {
    await useHistoryStore.getState().loadVersions(documentId);
  } catch (error) {
    console.warn('Could not reload the version history', error);
  }
}

/**
 * Keep `content` as a new version continuing from the document's head and
 * make it the head. The document's saved content is left as it is.
 */
async function keepVersion(
  documentId: string,
  content: string,
  reason: VersionReason,
  label?: string,
): Promise<VersionMeta> {
  const doc = useDocumentsStore.getState().getDocument(documentId);
  if (!doc) throw new Error(`No document ${documentId}`);
  const version = await createVersion({
    documentId,
    parentId: doc.headVersionId ?? null,
    content,
    title: doc.name,
    label,
    reason,
  });
  useDocumentsStore.getState().setHeadVersion(documentId, version.id);
  useHistoryStore.getState().setHeadContent(documentId, content);
  await refreshVersions(documentId);
  return version;
}

/** Save a document tab's edits, if it has any, without asking about versions. */
function saveTab(tabId: string): void {
  const tab = useTabsStore.getState().tabs.find((t) => t.id === tabId);
  if (!tab?.documentId || !tab.isDirty) return;
  useDocumentsStore.getState().updateDocument(tab.documentId, tab.content);
  useTabsStore.getState().markTabSaved(tab.id);
}

/**
 * How `content` stands against the document's head: unchanged, or with
 * changes not kept as a version. headSeq is null when there's no version.
 */
export async function unkeptState(
  documentId: string,
  content: string,
): Promise<{ unchanged: boolean; headSeq: number | null }> {
  const headContent = await useHistoryStore.getState().ensureHeadContent(documentId);
  return { unchanged: headContent !== null && headContent === content, headSeq: await headSeq(documentId) };
}

/** Lines changed from the head to `content`; null without a head. */
export async function statsSinceHead(documentId: string, content: string): Promise<DiffStats | null> {
  const headContent = await useHistoryStore.getState().ensureHeadContent(documentId);
  return headContent === null ? null : countLineChanges(headContent, content);
}

/**
 * Called after a document tab is saved: depending on the setting, ask
 * whether to keep a version, keep one, or do nothing.
 */
export async function afterSave(tabId: string): Promise<AfterSaveResult> {
  if (!isHistoryAvailable()) return { kind: 'none' };
  const tab = useTabsStore.getState().tabs.find((t) => t.id === tabId);
  if (!tab?.documentId) return { kind: 'none' };
  const { documentId, content } = tab;

  try {
    const { unchanged, headSeq: baseSeq } = await unkeptState(documentId, content);
    if (unchanged) {
      // Saved back to the head's text: nothing to ask about any more.
      const { prompt } = useHistoryStore.getState();
      if (prompt?.documentId === documentId) useHistoryStore.getState().setPrompt(null);
      return { kind: 'none' };
    }

    const setting = useUIStore.getState().saveVersionPrompt;
    if (setting === 'never') return { kind: 'none' };
    if (setting === 'always') return { kind: 'kept', version: await keepVersion(documentId, content, 'manual') };

    useHistoryStore.getState().setPrompt({ documentId, tabId, content, baseSeq, stats: null });
    void statsSinceHead(documentId, content).then((stats) => {
      const { prompt, setPrompt } = useHistoryStore.getState();
      // Only if the prompt is still the one opened here.
      if (prompt && prompt.tabId === tabId && prompt.content === content) setPrompt({ ...prompt, stats });
    }, () => {});
    return { kind: 'prompted' };
  } catch (error) {
    console.warn('Version history after saving failed', error);
    return { kind: 'failed' };
  }
}

/**
 * Keep the text the prompt was opened for as a new version. With `remember`,
 * also stop asking and always keep one.
 */
export async function keepVersionFromPrompt(opts: { label?: string; remember?: boolean } = {}): Promise<VersionMeta | null> {
  const { prompt, setPrompt } = useHistoryStore.getState();
  if (!prompt) return null;
  setPrompt(null);
  if (opts.remember) useUIStore.getState().setSaveVersionPrompt('always');
  return keepVersion(prompt.documentId, prompt.content, 'manual', opts.label);
}

/** Close the prompt without keeping a version. With `remember`, stop asking. */
export function dismissPrompt(opts: { remember?: boolean } = {}): void {
  useHistoryStore.getState().setPrompt(null);
  if (opts.remember) useUIStore.getState().setSaveVersionPrompt('never');
}

/**
 * Save the tab (if it has edits) and keep its text as a new version, without
 * asking. 'unchanged' when the text is the head's already.
 */
export async function saveAsNewVersion(
  tabId: string,
  label?: string,
): Promise<VersionMeta | { unchanged: true; headSeq: number | null }> {
  const tab = useTabsStore.getState().tabs.find((t) => t.id === tabId);
  if (!tab?.documentId) throw new Error(`Tab ${tabId} has no document`);
  const { documentId, content } = tab;
  const state = await unkeptState(documentId, content);
  saveTab(tabId);
  const { prompt, setPrompt } = useHistoryStore.getState();
  if (prompt?.documentId === documentId) setPrompt(null);
  if (state.unchanged) return { unchanged: true, headSeq: state.headSeq };
  return keepVersion(documentId, content, 'manual', label);
}

/**
 * "Save as new version…" from the save menu: a tab that isn't a document yet
 * needs saving first ('needs-document'); text that's the head's already is
 * only saved ('unchanged'); otherwise the dialog asking for a name opens.
 */
export async function requestSaveAsVersion(
  tabId: string,
): Promise<'none' | 'dialog' | 'needs-document' | { unchanged: true; headSeq: number | null }> {
  const tab = useTabsStore.getState().tabs.find((t) => t.id === tabId);
  if (!tab || tab.compare) return 'none';
  if (!tab.documentId) return 'needs-document';
  const state = await unkeptState(tab.documentId, tab.content);
  if (state.unchanged) {
    saveTab(tabId);
    return { unchanged: true, headSeq: state.headSeq };
  }
  useHistoryStore.getState().setVersionDialog({ tabId, documentId: tab.documentId, baseSeq: state.headSeq });
  return 'dialog';
}

/**
 * A new document's first save keeps its text as v1, without asking or
 * saying so. Failing here only means the document starts without versions.
 */
export async function createFirstVersion(documentId: string, content: string): Promise<void> {
  if (!isHistoryAvailable()) return;
  try {
    await keepVersion(documentId, content, 'first-save');
  } catch (error) {
    console.warn('Could not keep the first version', error);
  }
}

/** Keep a document's current text as its first version, from the empty history panel. */
export async function keepFirstVersion(documentId: string): Promise<VersionMeta> {
  const tab = documentTab(documentId);
  if (tab) saveTab(tab.id);
  const doc = useDocumentsStore.getState().getDocument(documentId);
  if (!doc) throw new Error(`No document ${documentId}`);
  return keepVersion(documentId, doc.content, 'manual');
}

/** Show a version, read-only, in place of the editor. */
export async function viewVersion(documentId: string, versionId: string): Promise<void> {
  const content = await getVersionContent(versionId);
  if (content === undefined) throw new Error(`Version ${versionId} has no content`);
  useHistoryStore.getState().setViewing({ documentId, versionId, content });
}

/** Name a version, or clear its name with an empty label. */
export async function renameVersion(documentId: string, versionId: string, label: string): Promise<void> {
  await labelVersion(versionId, label.trim() || null);
  await refreshVersions(documentId);
}

async function moveHead(documentId: string, versionId: string): Promise<CheckoutResult> {
  const content = await getVersionContent(versionId);
  if (content === undefined) throw new Error(`Version ${versionId} has no content`);
  const versions = await useHistoryStore.getState().loadVersions(documentId);
  const seq = versions.find((v) => v.id === versionId)?.seq ?? 0;

  useDocumentsStore.getState().updateDocument(documentId, content);
  useDocumentsStore.getState().setHeadVersion(documentId, versionId);
  const tab = documentTab(documentId);
  if (tab) useTabsStore.getState().replaceTabContent(tab.id, content);

  const history = useHistoryStore.getState();
  history.setHeadContent(documentId, content);
  if (history.viewing?.documentId === documentId) history.setViewing(null);
  if (history.prompt?.documentId === documentId) history.setPrompt(null);
  return { seq, laterCount: countLaterVersions(versions, seq) };
}

/**
 * Continue from a version: straight away when there's nothing unkept,
 * otherwise ask first (CheckoutDialog). Null means the dialog is open.
 */
export async function requestCheckout(documentId: string, versionId: string): Promise<CheckoutResult | null> {
  const doc = useDocumentsStore.getState().getDocument(documentId);
  if (!doc) throw new Error(`No document ${documentId}`);
  const tab = documentTab(documentId);
  const current = tab?.content ?? doc.content;
  const headContent = await useHistoryStore.getState().ensureHeadContent(documentId);
  if (headContent !== null && current === headContent) return moveHead(documentId, versionId);

  const seq = useHistoryStore.getState().versions[documentId]?.find((v) => v.id === versionId)?.seq
    ?? (await getVersion(versionId))?.seq
    ?? 0;
  useHistoryStore.getState().setPendingCheckout({
    documentId,
    versionId,
    seq,
    tabId: tab?.id ?? null,
    current,
    stats: null,
  });
  void statsSinceHead(documentId, current).then((stats) => {
    const { pendingCheckout, setPendingCheckout } = useHistoryStore.getState();
    if (pendingCheckout?.versionId === versionId && pendingCheckout.current === current) {
      setPendingCheckout({ ...pendingCheckout, stats });
    }
  }, () => {});
  return null;
}

/**
 * Answer the checkout dialog: keep the unkept changes as a version first,
 * or discard them. Null when there was nothing pending or it was cancelled.
 */
export async function confirmCheckout(choice: 'keep' | 'discard' | 'cancel'): Promise<CheckoutResult | null> {
  const { pendingCheckout, setPendingCheckout } = useHistoryStore.getState();
  setPendingCheckout(null);
  if (!pendingCheckout || choice === 'cancel') return null;
  const { documentId, versionId, current } = pendingCheckout;
  if (choice === 'keep') await keepVersion(documentId, current, 'before-checkout');
  return moveHead(documentId, versionId);
}

/** Number of versions deleting the document would delete too; 0 if unknown. */
export async function versionCountForDelete(documentId: string): Promise<number> {
  if (!isHistoryAvailable()) return 0;
  try {
    return await countVersions(documentId);
  } catch {
    return 0;
  }
}

/** Delete a document and its versions. */
export async function deleteDocumentWithHistory(documentId: string): Promise<void> {
  useDocumentsStore.getState().deleteDocument(documentId);
  useHistoryStore.getState().forget(documentId);
  if (!isHistoryAvailable()) return;
  try {
    await deleteDocumentHistory(documentId);
  } catch (error) {
    console.warn('Could not delete the version history', error);
  }
}

function sameSource(a: CompareSource | null, b: CompareSource | null): boolean {
  if (!a || !b) return a === b;
  if (a.kind === 'working' && b.kind === 'working') return a.tabId === b.tabId;
  if (a.kind === 'document' && b.kind === 'document') return a.documentId === b.documentId;
  if (a.kind === 'version' && b.kind === 'version') return a.versionId === b.versionId;
  return false;
}

/**
 * Open a comparison tab with the last used mode and options, or go to the
 * one already comparing the same two; returns its id.
 */
export function openCompare(left: CompareSource | null, right: CompareSource | null): string {
  const ui = useUIStore.getState();
  // The panel follows the active tab, which is now the comparison.
  if (ui.isHistoryPanelOpen) ui.closeHistoryPanel();
  useHistoryStore.getState().setViewing(null);
  useHistoryStore.getState().setSelecting(false);

  const tabs = useTabsStore.getState();
  if (left && right) {
    const existing = tabs.tabs.find((t) => t.compare && sameSource(t.compare.left, left) && sameSource(t.compare.right, right));
    if (existing) {
      tabs.setActiveTab(existing.id);
      return existing.id;
    }
  }
  const { mode, options } = ui.compareDefaults;
  return tabs.addCompareTab({ left, right, mode, options: { ...options } });
}

/** What a tab holds right now, as one side of a comparison. */
export function workingSource(tabId: string): CompareSource {
  const documentId = useTabsStore.getState().tabs.find((t) => t.id === tabId)?.documentId ?? undefined;
  return documentId ? { kind: 'working', tabId, documentId } : { kind: 'working', tabId };
}

/** The document as it is now: the text being edited if it's open, else as saved. */
export function currentSource(documentId: string): CompareSource {
  const tab = documentTab(documentId);
  return tab ? workingSource(tab.id) : { kind: 'document', documentId };
}

/** The document one side belongs to: an open tab's own document first. */
export function sourceDocumentId(source: CompareSource): string | null {
  if (source.kind !== 'working') return source.documentId;
  const tab = useTabsStore.getState().tabs.find((t) => t.id === source.tabId);
  return tab?.documentId ?? source.documentId ?? null;
}

/**
 * How far back one state of a document is: its versions in the order they
 * were kept, then the saved text, then the text being edited.
 */
function stateAge(source: CompareSource): number {
  if (source.kind === 'working') return Number.MAX_SAFE_INTEGER;
  if (source.kind === 'document') return Number.MAX_SAFE_INTEGER - 1;
  const versions = useHistoryStore.getState().versions[source.documentId];
  return versions?.find((v) => v.id === source.versionId)?.seq ?? 0;
}

/**
 * Two states of one document read oldest first, so they swap when the newer
 * one is on the left. Sides from different documents stay where they are.
 */
export function orderSides(
  left: CompareSource | null,
  right: CompareSource | null,
): { left: CompareSource | null; right: CompareSource | null } {
  if (left && right) {
    const documentId = sourceDocumentId(left);
    if (documentId && documentId === sourceDocumentId(right) && stateAge(left) > stateAge(right)) {
      return { left: right, right: left };
    }
  }
  return { left, right };
}

/** A comparison still waiting for one or both sides to be picked. */
export function isPickingSide(compare: CompareTabState | undefined): boolean {
  return !!compare && (!compare.left || !compare.right);
}

/**
 * Put `source` on the comparison's empty side, the left one first, and order
 * the two. Returns false when both sides are already chosen or `source` is
 * the side already there.
 */
export function fillCompareSide(tabId: string, source: CompareSource): boolean {
  const compare = useTabsStore.getState().tabs.find((t) => t.id === tabId)?.compare;
  if (!compare || !isPickingSide(compare)) return false;
  if (sameSource(compare.left ?? compare.right, source)) return false;
  const next = compare.left ? orderSides(compare.left, source) : orderSides(source, compare.right);
  useTabsStore.getState().updateCompareTab(tabId, next);
  return true;
}

/**
 * "Compare documents": start from the tab being edited when it holds
 * something, and pick the other side in the comparison tab (or the sidebar).
 * A comparison already waiting for a side stays as it is.
 */
export function startCompare(): string {
  const { tabs, activeTabId } = useTabsStore.getState();
  const active = tabs.find((t) => t.id === activeTabId);
  if (active?.compare && isPickingSide(active.compare)) return active.id;
  const anchor =
    active && !active.compare && (active.documentId || active.content.trim()) ? workingSource(active.id) : null;
  return openCompare(anchor, null);
}

/**
 * Compare with text from outside the documents, a file or pasted text: it
 * opens in a tab of its own, behind the comparison, and goes on the empty
 * side. Returns false when no side is waiting.
 */
export function fillCompareSideWithText(
  compareTabId: string,
  text: { content: string; title: string; unsaved?: boolean },
): boolean {
  const tabs = useTabsStore.getState();
  if (!isPickingSide(tabs.tabs.find((t) => t.id === compareTabId)?.compare)) return false;
  const tabId = tabs.addTab(text);
  // addTab brings the new tab to the front; the comparison stays there.
  tabs.setActiveTab(compareTabId);
  return fillCompareSide(compareTabId, workingSource(tabId));
}

/**
 * Close a comparison and go back to a tab it compared, the left one first
 * (where it started from), rather than whichever tab is next to it: on narrow
 * screens there's no tab bar to go anywhere else.
 */
export function closeCompare(tabId: string): void {
  const tabs = useTabsStore.getState();
  const compare = tabs.tabs.find((t) => t.id === tabId)?.compare;
  if (!compare) return;
  const back = [compare.left, compare.right].find(
    (source) => source?.kind === 'working' && tabs.tabs.some((t) => t.id === source.tabId),
  );
  tabs.removeTab(tabId);
  if (back?.kind === 'working') tabs.setActiveTab(back.tabId);
}

/** Compare a version (before) with the document now (after). */
export function compareWithCurrent(documentId: string, versionId: string): string {
  return openCompare({ kind: 'version', documentId, versionId }, currentSource(documentId));
}

/** Compare a version with the one it continues from. */
export function compareWithParent(version: VersionMeta): string | null {
  if (!version.parentId) return null;
  const { documentId } = version;
  return openCompare(
    { kind: 'version', documentId, versionId: version.parentId },
    { kind: 'version', documentId, versionId: version.id },
  );
}

/** Compare two versions, the older one on the left. */
export function compareVersions(a: VersionMeta, b: VersionMeta): string {
  const [before, after] = a.seq <= b.seq ? [a, b] : [b, a];
  return openCompare(
    { kind: 'version', documentId: before.documentId, versionId: before.id },
    { kind: 'version', documentId: after.documentId, versionId: after.id },
  );
}
