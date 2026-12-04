import { describe, expect, it } from 'vitest';
import type { VersionMeta } from '@/types/history';
import { compareTabTitle, sourceName, type SourceContext } from '../sourceName';

const words = { working: 'editing', saved: 'saved', choose: 'Choose…', untitled: 'Untitled' };

const version = (seq: number, label?: string): VersionMeta => ({
  id: `v${seq}`,
  documentId: 'd1',
  parentId: null,
  seq,
  createdAt: 0,
  title: 'Report',
  label,
  reason: 'manual',
  hash: '',
  size: 0,
  stats: null,
});

const ctx: SourceContext = {
  tabs: [
    { id: 't1', title: 'Report', content: '', documentId: 'd1' },
    { id: 't2', title: 'Untitled', content: '# Notes\n', documentId: null },
  ],
  documents: [{ id: 'd1', name: 'Report' }],
  versions: { d1: [version(3, 'first draft'), version(2)] },
};

describe('sourceName', () => {
  it('names each kind of source', () => {
    expect(sourceName({ kind: 'version', documentId: 'd1', versionId: 'v3' }, ctx, words)).toBe('Report v3 first draft');
    expect(sourceName({ kind: 'version', documentId: 'd1', versionId: 'v2' }, ctx, words)).toBe('Report v2');
    expect(sourceName({ kind: 'working', tabId: 't1' }, ctx, words)).toBe('Report (editing)');
    expect(sourceName({ kind: 'working', tabId: 't2' }, ctx, words)).toBe('Notes');
    expect(sourceName({ kind: 'document', documentId: 'd1' }, ctx, words)).toBe('Report (saved)');
    expect(sourceName(null, ctx, words)).toBe('Choose…');
  });

  it('builds the comparison tab title from both sides', () => {
    const title = compareTabTitle(
      {
        left: { kind: 'version', documentId: 'd1', versionId: 'v2' },
        right: { kind: 'working', tabId: 't1' },
        mode: 'split',
        options: { collapse: true, granularity: 'word', ignoreWhitespace: false },
      },
      ctx,
      words,
    );
    expect(title).toBe('Report v2 ↔ Report (editing)');
  });
});
