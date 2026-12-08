import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import { useUIStore } from '@/stores/uiStore';
import { resetHistoryDbForTests } from '../db';
import { countVersions, getVersionContent, listVersions } from '../versions';
import {
  afterSave,
  closeCompare,
  confirmCheckout,
  createFirstVersion,
  deleteDocumentWithHistory,
  dismissPrompt,
  fillCompareSide,
  fillCompareSideWithText,
  keepVersionFromPrompt,
  openCompare,
  orderSides,
  requestCheckout,
  requestSaveAsVersion,
  saveAsNewVersion,
  startCompare,
} from '../actions';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetHistoryDbForTests();
  useDocumentsStore.setState({ documents: [], folders: [] });
  useTabsStore.setState({ tabs: [], activeTabId: null });
  useHistoryStore.setState({
    versions: {},
    headContent: {},
    prompt: null,
    viewing: null,
    pendingCheckout: null,
    versionDialog: null,
    selecting: false,
    selection: [],
  });
  useUIStore.setState({ saveVersionPrompt: 'ask', isHistoryPanelOpen: false });
});

/** A saved document open in a tab, with its first version kept like a first save does. */
async function openDocument(content: string) {
  const documentId = useDocumentsStore.getState().saveDocument('Report', content, 'root');
  const tabId = useTabsStore.getState().addTab({ documentId, content, title: 'Report' });
  await createFirstVersion(documentId, content);
  return { documentId, tabId };
}

/** Type into the tab and save, as ⌘S does before afterSave. */
function editAndSave(tabId: string, documentId: string, content: string) {
  useTabsStore.getState().updateTabContent(tabId, content);
  useDocumentsStore.getState().updateDocument(documentId, content);
  useTabsStore.getState().markTabSaved(tabId);
}

const head = (documentId: string) => useDocumentsStore.getState().getDocument(documentId)?.headVersionId;

describe('first save', () => {
  it('keeps the text as v1 and points the document at it', async () => {
    const { documentId } = await openDocument('# Report\n');
    const versions = await listVersions(documentId);
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({ seq: 1, reason: 'first-save', parentId: null });
    expect(head(documentId)).toBe(versions[0].id);
  });
});

describe('afterSave', () => {
  it('does nothing when the text is the head version', async () => {
    const { tabId } = await openDocument('same\n');
    expect(await afterSave(tabId)).toEqual({ kind: 'none' });
    expect(useHistoryStore.getState().prompt).toBeNull();
  });

  it('asks, with what changed since the head, when the setting is "ask"', async () => {
    const { documentId, tabId } = await openDocument('one\n');
    editAndSave(tabId, documentId, 'one\ntwo\n');
    expect(await afterSave(tabId)).toEqual({ kind: 'prompted' });
    const prompt = useHistoryStore.getState().prompt;
    expect(prompt).toMatchObject({ documentId, tabId, content: 'one\ntwo\n', baseSeq: 1 });
    // Stats are filled in after the prompt opens.
    await expect.poll(() => useHistoryStore.getState().prompt?.stats).toEqual({ added: 1, removed: 0 });
    expect(await countVersions(documentId)).toBe(1);
  });

  it('keeps a version without asking when the setting is "always"', async () => {
    useUIStore.setState({ saveVersionPrompt: 'always' });
    const { documentId, tabId } = await openDocument('one\n');
    editAndSave(tabId, documentId, 'two\n');
    const result = await afterSave(tabId);
    expect(result.kind).toBe('kept');
    expect(result.kind === 'kept' && result.version.seq).toBe(2);
    expect(useHistoryStore.getState().prompt).toBeNull();
  });

  it('only saves when the setting is "never"', async () => {
    useUIStore.setState({ saveVersionPrompt: 'never' });
    const { documentId, tabId } = await openDocument('one\n');
    editAndSave(tabId, documentId, 'two\n');
    expect(await afterSave(tabId)).toEqual({ kind: 'none' });
    expect(await countVersions(documentId)).toBe(1);
  });

  it('asks about a first version for a document saved before versions existed', async () => {
    const documentId = useDocumentsStore.getState().saveDocument('Old', 'text\n', 'root');
    const tabId = useTabsStore.getState().addTab({ documentId, content: 'text\n' });
    expect(await afterSave(tabId)).toEqual({ kind: 'prompted' });
    expect(useHistoryStore.getState().prompt?.baseSeq).toBeNull();
  });
});

describe('the prompt', () => {
  it('keeps the text as saved, named, continuing from the head', async () => {
    const { documentId, tabId } = await openDocument('one\n');
    const v1 = head(documentId);
    editAndSave(tabId, documentId, 'one\ntwo\n');
    await afterSave(tabId);
    const version = await keepVersionFromPrompt({ label: '  draft  ' });
    expect(version).toMatchObject({ seq: 2, label: 'draft', parentId: v1, stats: { added: 1, removed: 0 } });
    expect(head(documentId)).toBe(version?.id);
    expect(useHistoryStore.getState().prompt).toBeNull();
    expect(useHistoryStore.getState().headContent[documentId]).toBe('one\ntwo\n');
    // Saving the same text again has nothing new to ask about.
    expect(await afterSave(tabId)).toEqual({ kind: 'none' });
  });

  it('remembers "keep" as always and "not now" as never', async () => {
    const { documentId, tabId } = await openDocument('one\n');
    editAndSave(tabId, documentId, 'two\n');
    await afterSave(tabId);
    await keepVersionFromPrompt({ remember: true });
    expect(useUIStore.getState().saveVersionPrompt).toBe('always');

    useUIStore.setState({ saveVersionPrompt: 'ask' });
    editAndSave(tabId, documentId, 'three\n');
    await afterSave(tabId);
    dismissPrompt({ remember: true });
    expect(useUIStore.getState().saveVersionPrompt).toBe('never');
    expect(useHistoryStore.getState().prompt).toBeNull();
  });
});

describe('save as new version', () => {
  it('saves unsaved edits and keeps them', async () => {
    const { documentId, tabId } = await openDocument('one\n');
    useTabsStore.getState().updateTabContent(tabId, 'edited\n');
    const result = await saveAsNewVersion(tabId, 'v2 name');
    expect(result).toMatchObject({ seq: 2, label: 'v2 name' });
    expect(useDocumentsStore.getState().getDocument(documentId)?.content).toBe('edited\n');
    expect(useTabsStore.getState().tabs[0].isDirty).toBe(false);
  });

  it('says there is nothing new when the text is the head version', async () => {
    const { tabId } = await openDocument('one\n');
    expect(await requestSaveAsVersion(tabId)).toEqual({ unchanged: true, headSeq: 1 });
    expect(useHistoryStore.getState().versionDialog).toBeNull();
  });

  it('opens the name dialog when there are changes, and asks for a save first without a document', async () => {
    const { documentId, tabId } = await openDocument('one\n');
    useTabsStore.getState().updateTabContent(tabId, 'two\n');
    expect(await requestSaveAsVersion(tabId)).toBe('dialog');
    expect(useHistoryStore.getState().versionDialog).toEqual({ tabId, documentId, baseSeq: 1 });

    const draft = useTabsStore.getState().addTab({ content: 'draft' });
    expect(await requestSaveAsVersion(draft)).toBe('needs-document');
  });
});

describe('continuing from a version', () => {
  async function threeVersions() {
    const { documentId, tabId } = await openDocument('v1\n');
    for (const text of ['v2\n', 'v3\n']) {
      editAndSave(tabId, documentId, text);
      await afterSave(tabId);
      await keepVersionFromPrompt();
    }
    const versions = await listVersions(documentId);
    return { documentId, tabId, versions };
  }

  it('goes straight there when nothing is unkept, and keeps the later versions', async () => {
    const { documentId, tabId, versions } = await threeVersions();
    const v1 = versions.find((v) => v.seq === 1)!;
    const result = await requestCheckout(documentId, v1.id);
    expect(result).toEqual({ seq: 1, laterCount: 2 });
    expect(head(documentId)).toBe(v1.id);
    expect(useDocumentsStore.getState().getDocument(documentId)?.content).toBe('v1\n');
    const tab = useTabsStore.getState().tabs.find((t) => t.id === tabId)!;
    expect(tab.content).toBe('v1\n');
    expect(tab.isDirty).toBe(false);
    expect(await countVersions(documentId)).toBe(3);
  });

  it('asks first when there are unkept changes, and can keep them', async () => {
    const { documentId, tabId, versions } = await threeVersions();
    const v1 = versions.find((v) => v.seq === 1)!;
    const v3 = versions.find((v) => v.seq === 3)!;
    useTabsStore.getState().updateTabContent(tabId, 'v3 edited\n');

    expect(await requestCheckout(documentId, v1.id)).toBeNull();
    expect(useHistoryStore.getState().pendingCheckout).toMatchObject({ versionId: v1.id, seq: 1, current: 'v3 edited\n' });

    const result = await confirmCheckout('keep');
    expect(result).toEqual({ seq: 1, laterCount: 3 });
    const all = await listVersions(documentId);
    const kept = all.find((v) => v.seq === 4)!;
    expect(kept).toMatchObject({ reason: 'before-checkout', parentId: v3.id });
    expect(await getVersionContent(kept.id)).toBe('v3 edited\n');
    expect(head(documentId)).toBe(v1.id);
  });

  it('can discard the unkept changes, or stay', async () => {
    const { documentId, tabId, versions } = await threeVersions();
    const v2 = versions.find((v) => v.seq === 2)!;
    useTabsStore.getState().updateTabContent(tabId, 'unkept\n');

    await requestCheckout(documentId, v2.id);
    expect(await confirmCheckout('cancel')).toBeNull();
    expect(useTabsStore.getState().tabs[0].content).toBe('unkept\n');

    await requestCheckout(documentId, v2.id);
    expect(await confirmCheckout('discard')).toEqual({ seq: 2, laterCount: 1 });
    expect(useTabsStore.getState().tabs[0].content).toBe('v2\n');
    expect(await countVersions(documentId)).toBe(3);
  });

  it('starts a branch: a version kept after going back continues from there', async () => {
    const { documentId, tabId, versions } = await threeVersions();
    const v1 = versions.find((v) => v.seq === 1)!;
    await requestCheckout(documentId, v1.id);
    editAndSave(tabId, documentId, 'v1 then more\n');
    await afterSave(tabId);
    const v4 = await keepVersionFromPrompt();
    expect(v4).toMatchObject({ seq: 4, parentId: v1.id });
  });
});

describe('deleting a document', () => {
  it('deletes its versions too', async () => {
    const { documentId } = await openDocument('one\n');
    await deleteDocumentWithHistory(documentId);
    expect(useDocumentsStore.getState().getDocument(documentId)).toBeUndefined();
    expect(await countVersions(documentId)).toBe(0);
  });
});

describe('openCompare', () => {
  it('reuses the tab already comparing the same two', async () => {
    const { documentId, tabId } = await openDocument('one\n');
    const left = { kind: 'version' as const, documentId, versionId: head(documentId)! };
    const right = { kind: 'working' as const, tabId };
    const first = openCompare(left, right);
    useTabsStore.getState().setActiveTab(tabId);
    expect(openCompare(left, right)).toBe(first);
    expect(useTabsStore.getState().activeTabId).toBe(first);
    expect(useTabsStore.getState().tabs.filter((t) => t.compare)).toHaveLength(1);
  });

  it('starts from the last used mode and options', () => {
    useUIStore.getState().setCompareDefaults({ mode: 'unified', options: { collapse: false } });
    const id = openCompare(null, null);
    const compare = useTabsStore.getState().tabs.find((t) => t.id === id)?.compare;
    expect(compare).toMatchObject({ left: null, right: null, mode: 'unified', options: { collapse: false } });
  });
});

describe('picking what to compare', () => {
  const compareOf = (id: string) => useTabsStore.getState().tabs.find((t) => t.id === id)?.compare;

  it('starts from the tab being edited, or from nothing for an empty tab', async () => {
    const { tabId } = await openDocument('one\n');
    const id = startCompare();
    expect(compareOf(id)).toMatchObject({ left: { kind: 'working', tabId }, right: null });

    const blank = useTabsStore.getState().addTab({ content: '' });
    useTabsStore.getState().setActiveTab(blank);
    expect(compareOf(startCompare())).toMatchObject({ left: null, right: null });
  });

  it('stays on a comparison that is still waiting for a side', () => {
    const id = openCompare(null, null);
    expect(startCompare()).toBe(id);
    expect(useTabsStore.getState().tabs.filter((t) => t.compare)).toHaveLength(1);
  });

  it('fills the left side first, then the right, and no further', () => {
    const a = useDocumentsStore.getState().saveDocument('A', 'a\n', 'root');
    const b = useDocumentsStore.getState().saveDocument('B', 'b\n', 'root');
    const c = useDocumentsStore.getState().saveDocument('C', 'c\n', 'root');
    const id = openCompare(null, null);
    expect(fillCompareSide(id, { kind: 'document', documentId: b })).toBe(true);
    expect(fillCompareSide(id, { kind: 'document', documentId: a })).toBe(true);
    // Different documents stay in the order they were picked.
    expect(compareOf(id)).toMatchObject({ left: { documentId: b }, right: { documentId: a } });
    expect(fillCompareSide(id, { kind: 'document', documentId: c })).toBe(false);
  });

  it("won't put the same thing on both sides", () => {
    const a = useDocumentsStore.getState().saveDocument('A', 'a\n', 'root');
    const id = openCompare({ kind: 'document', documentId: a }, null);
    expect(fillCompareSide(id, { kind: 'document', documentId: a })).toBe(false);
    expect(compareOf(id)?.right).toBeNull();
  });

  it('puts the older state of one document first', async () => {
    const { documentId, tabId } = await openDocument('one\n');
    editAndSave(tabId, documentId, 'two\n');
    await saveAsNewVersion(tabId);
    await useHistoryStore.getState().loadVersions(documentId);
    const [v2, v1] = useHistoryStore.getState().versions[documentId]!;
    const working = { kind: 'working' as const, tabId, documentId };
    const saved = { kind: 'document' as const, documentId };
    const version = (v: { id: string }) => ({ kind: 'version' as const, documentId, versionId: v.id });

    expect(orderSides(working, saved)).toEqual({ left: saved, right: working });
    expect(orderSides(saved, version(v1))).toEqual({ left: version(v1), right: saved });
    expect(orderSides(version(v2), version(v1))).toEqual({ left: version(v1), right: version(v2) });
    expect(orderSides(version(v1), working)).toEqual({ left: version(v1), right: working });

    const id = openCompare(working, null);
    fillCompareSide(id, saved);
    expect(compareOf(id)).toMatchObject({ left: saved, right: working });
  });

  it('compares with pasted text in a tab of its own, keeping the comparison in front', async () => {
    const { tabId } = await openDocument('one\n');
    const id = startCompare();
    expect(fillCompareSideWithText(id, { content: 'two\n', title: 'Pasted', unsaved: true })).toBe(true);

    const { tabs, activeTabId } = useTabsStore.getState();
    const pasted = tabs.find((t) => t.title === 'Pasted')!;
    expect(pasted).toMatchObject({ content: 'two\n', isDirty: true, documentId: null });
    expect(activeTabId).toBe(id);
    expect(compareOf(id)).toMatchObject({ left: { tabId }, right: { kind: 'working', tabId: pasted.id } });

    // Both sides are chosen: nothing more goes in, and no tab is added.
    expect(fillCompareSideWithText(id, { content: 'three\n', title: 'More' })).toBe(false);
    expect(useTabsStore.getState().tabs).toHaveLength(3);
  });

  it('goes back to the tab it started from when closed', async () => {
    const { tabId } = await openDocument('one\n');
    useTabsStore.getState().addTab({ content: 'other\n' });
    useTabsStore.getState().setActiveTab(tabId);
    const id = startCompare();

    closeCompare(id);
    const { tabs, activeTabId } = useTabsStore.getState();
    expect(tabs.some((t) => t.compare)).toBe(false);
    // Not the tab next to it, which is the other one.
    expect(activeTabId).toBe(tabId);
  });
});
