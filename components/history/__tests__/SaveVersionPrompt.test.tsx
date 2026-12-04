import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetHistoryDbForTests } from '@/lib/history/db';
import { afterSave, createFirstVersion } from '@/lib/history/actions';
import { countVersions } from '@/lib/history/versions';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import { useUIStore } from '@/stores/uiStore';
import { SaveVersionPrompt } from '../SaveVersionPrompt';

vi.mock('next/navigation', () => ({ useParams: () => ({ locale: 'ko' }) }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), info: vi.fn(), error: vi.fn() }) }));

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetHistoryDbForTests();
  useDocumentsStore.setState({ documents: [], folders: [] });
  useTabsStore.setState({ tabs: [], activeTabId: null });
  useHistoryStore.setState({ versions: {}, headContent: {}, prompt: null });
  useUIStore.setState({ saveVersionPrompt: 'ask' });
});

/** A document with v1, edited and saved, so the prompt is up. */
async function promptAfterSave() {
  const documentId = useDocumentsStore.getState().saveDocument('보고서', 'one\n', 'root');
  const tabId = useTabsStore.getState().addTab({ documentId, content: 'one\n' });
  await createFirstVersion(documentId, 'one\n');
  useTabsStore.getState().updateTabContent(tabId, 'one\ntwo\n');
  useDocumentsStore.getState().updateDocument(documentId, 'one\ntwo\n');
  useTabsStore.getState().markTabSaved(tabId);
  await afterSave(tabId);
  return { documentId, tabId };
}

describe('SaveVersionPrompt', () => {
  it('shows after saving without taking focus', async () => {
    const editor = document.createElement('textarea');
    document.body.appendChild(editor);
    editor.focus();
    await promptAfterSave();
    render(<SaveVersionPrompt />);
    expect(screen.getByRole('dialog', { name: '새 버전으로도 남길까요?' })).toBeInTheDocument();
    expect(document.activeElement).toBe(editor);
    editor.remove();
  });

  it('keeps a version when saving again (Ctrl+S)', async () => {
    const { documentId } = await promptAfterSave();
    render(<SaveVersionPrompt />);
    await act(async () => {
      fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    });
    await vi.waitFor(async () => expect(await countVersions(documentId)).toBe(2));
    expect(useHistoryStore.getState().prompt).toBeNull();
  });

  it('keeps a version with the typed name on Enter', async () => {
    const { documentId } = await promptAfterSave();
    render(<SaveVersionPrompt />);
    const name = screen.getByRole('textbox');
    fireEvent.change(name, { target: { value: '1차 검토' } });
    await act(async () => {
      fireEvent.keyDown(name, { key: 'Enter' });
    });
    await vi.waitFor(() => expect(useHistoryStore.getState().versions[documentId]?.[0]?.label).toBe('1차 검토'));
  });

  it('closes when editing resumes', async () => {
    const { tabId } = await promptAfterSave();
    render(<SaveVersionPrompt />);
    act(() => useTabsStore.getState().updateTabContent(tabId, 'one\ntwo\nthree\n'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(useHistoryStore.getState().prompt).toBeNull();
  });

  it('closes on "not now" without keeping anything', async () => {
    const { documentId } = await promptAfterSave();
    render(<SaveVersionPrompt />);
    fireEvent.click(screen.getByRole('button', { name: '그냥 두기' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await countVersions(documentId)).toBe(1);
  });
});
