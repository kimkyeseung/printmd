import { describe, expect, it } from 'vitest';
import type { Document, Folder } from '@/stores/documentsStore';
import type { Tab } from '@/types/editor';
import { collectSources } from '../sources';

const doc = (id: string, patch: Partial<Document> = {}): Document => ({
  id,
  name: id,
  content: `saved ${id}`,
  folderId: 'root',
  createdAt: 0,
  updatedAt: 0,
  ...patch,
});

const tab = (id: string, patch: Partial<Tab> = {}): Tab => ({
  id,
  documentId: null,
  title: 'Untitled',
  content: '',
  lastSavedContent: '',
  isDirty: false,
  ...patch,
});

const folders: Folder[] = [
  { id: 'a', name: 'Work', parentId: null },
  { id: 'b', name: 'Notes', parentId: 'a' },
];

describe('collectSources', () => {
  it('gives each document its folder path', () => {
    const sources = collectSources([doc('d1', { folderId: 'b' }), doc('d2')], folders, [], null);
    expect(sources.map((s) => s.folderPath)).toEqual(['Work/Notes', '']);
  });

  it('searches an open document as its tab has it when it has unsaved edits', () => {
    const tabs = [tab('t1', { documentId: 'd1', content: 'edited', isDirty: true })];
    const [source] = collectSources([doc('d1')], [], tabs, 't1');
    expect(source).toMatchObject({ content: 'edited', tabId: 't1', isDirty: true, isActive: true });
  });

  it('uses the saved text for a clean tab, which may be empty right after a reload', () => {
    const tabs = [tab('t1', { documentId: 'd1', content: '' })];
    const [source] = collectSources([doc('d1')], [], tabs, null);
    expect(source.content).toBe('saved d1');
    expect(source.isActive).toBe(false);
  });

  it('includes drafts and leaves out comparison tabs', () => {
    const tabs = [
      tab('draft', { content: '# My title\n\nbody' }),
      tab('cmp', { compare: { left: null, right: null } as unknown as Tab['compare'] }),
    ];
    const sources = collectSources([], [], tabs, 'draft');
    expect(sources).toHaveLength(1);
    expect(sources[0]).toMatchObject({ key: 'tab:draft', documentId: null, tabId: 'draft', name: 'My title' });
  });

  it('keeps only the active tab for the current-document scope', () => {
    const tabs = [tab('t1', { documentId: 'd1' }), tab('t2', { content: 'draft' })];
    const sources = collectSources([doc('d1'), doc('d2')], [], tabs, 't1', 'current');
    expect(sources.map((s) => s.key)).toEqual(['d1']);
  });
});
