import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetHistoryDbForTests } from '../db';
import {
  countVersions,
  createVersion,
  deleteDocumentHistory,
  deleteVersion,
  getVersionContent,
  labelVersion,
  listVersions,
} from '../versions';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetHistoryDbForTests();
});

const keep = (documentId: string, content: string, parentId: string | null = null) =>
  createVersion({ documentId, parentId, content, title: 'doc', reason: 'manual' });

describe('createVersion', () => {
  it('numbers versions per document and stores the text apart', async () => {
    const a1 = await keep('a', 'one\n');
    const a2 = await keep('a', 'one\ntwo\n', a1.id);
    const b1 = await keep('b', 'other\n');
    expect([a1.seq, a2.seq, b1.seq]).toEqual([1, 2, 1]);
    expect(await getVersionContent(a2.id)).toBe('one\ntwo\n');
    expect(a2).not.toHaveProperty('content');
  });

  it('counts the lines changed since the parent', async () => {
    const first = await keep('a', 'one\n');
    const second = await keep('a', 'one\ntwo\nthree\n', first.id);
    expect(first.stats).toBeNull();
    expect(second.stats).toEqual({ added: 2, removed: 0 });
  });

  it('hashes the text and trims the label', async () => {
    const version = await createVersion({
      documentId: 'a',
      parentId: null,
      content: 'x',
      title: 'doc',
      label: '  1차 제출본 ',
      reason: 'first-save',
    });
    expect(version.hash).toMatch(/^[0-9a-f]{32}$/);
    expect(version.label).toBe('1차 제출본');
  });

  it('gives different numbers to versions kept at the same time', async () => {
    const kept = await Promise.all([keep('a', '1'), keep('a', '2'), keep('a', '3')]);
    expect(kept.map((k) => k.seq).sort()).toEqual([1, 2, 3]);
  });
});

describe('listVersions', () => {
  it('lists one document’s versions, newest first', async () => {
    const v1 = await keep('a', '1');
    await keep('b', 'x');
    await keep('a', '2', v1.id);
    expect((await listVersions('a')).map((v) => v.seq)).toEqual([2, 1]);
  });
});

describe('labelVersion', () => {
  it('sets and clears a name', async () => {
    const v1 = await keep('a', '1');
    expect((await labelVersion(v1.id, '제출본')).label).toBe('제출본');
    expect((await labelVersion(v1.id, ' ')).label).toBeUndefined();
    expect((await listVersions('a'))[0].label).toBeUndefined();
  });
});

describe('deleteVersion', () => {
  it('reconnects versions that continued from the deleted one to its parent', async () => {
    const v1 = await keep('a', '1');
    const v2 = await keep('a', '2', v1.id);
    const v3 = await keep('a', '3', v2.id);
    await deleteVersion(v2.id);
    const left = await listVersions('a');
    expect(left.map((v) => v.id)).toEqual([v3.id, v1.id]);
    expect(left[0].parentId).toBe(v1.id);
    expect(await getVersionContent(v2.id)).toBeUndefined();
  });
});

describe('deleteDocumentHistory', () => {
  it('deletes one document’s versions and says how many', async () => {
    const v1 = await keep('a', '1');
    await keep('a', '2', v1.id);
    await keep('b', 'x');
    expect(await deleteDocumentHistory('a')).toBe(2);
    expect(await countVersions('a')).toBe(0);
    expect(await countVersions('b')).toBe(1);
    expect(await getVersionContent(v1.id)).toBeUndefined();
  });
});
