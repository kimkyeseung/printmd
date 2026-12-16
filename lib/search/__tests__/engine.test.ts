import { describe, expect, it } from 'vitest';
import {
  MAX_LINES_PER_DOCUMENT,
  searchDocuments,
  type SearchOptions,
  type SearchSource,
} from '../engine';

const defaults: SearchOptions = { caseSensitive: false, wholeWord: false };

function source(content: string, patch: Partial<SearchSource> = {}): SearchSource {
  return {
    key: patch.key ?? 'doc',
    documentId: 'doc',
    tabId: null,
    name: 'Doc',
    folderPath: '',
    content,
    isDirty: false,
    isActive: false,
    updatedAt: 0,
    ...patch,
  };
}

const run = (content: string, query: string, options: Partial<SearchOptions> = {}) =>
  searchDocuments([source(content)], query, { ...defaults, ...options });

describe('searchDocuments', () => {
  it('finds nothing for an empty or blank query', () => {
    expect(run('hello', '').documents).toEqual([]);
    expect(run('hello', '   ').documents).toEqual([]);
  });

  it('reports each matching line with the first match position', () => {
    const { documents, totalMatches } = run('intro\nfoo bar foo\nnone\n  foo', 'foo');
    expect(totalMatches).toBe(3);
    const lines = documents[0].lines;
    expect(lines.map((l) => [l.line, l.column, l.length])).toEqual([
      [1, 0, 3],
      [3, 2, 3],
    ]);
    expect(lines[0].highlights).toEqual([
      [0, 3],
      [8, 11],
    ]);
    // Indentation is left out of the snippet.
    expect(lines[1].snippet).toBe('foo');
    expect(lines[1].highlights).toEqual([[0, 3]]);
  });

  it('ignores case unless asked', () => {
    expect(run('Hello HELLO', 'hello').totalMatches).toBe(2);
    expect(run('Hello HELLO', 'hello', { caseSensitive: true }).totalMatches).toBe(0);
    expect(run('Hello HELLO', 'HELLO', { caseSensitive: true }).totalMatches).toBe(1);
  });

  it('matches Hangul stored as decomposed jamo (NFD), in source positions', () => {
    const nfd = '최종 보고서'.normalize('NFD');
    const { documents } = run(`- ${nfd} 제출`, '보고서');
    const [hit] = documents[0].lines;
    const line = `- ${nfd} 제출`;
    expect(line.slice(hit.column, hit.column + hit.length).normalize('NFC')).toBe('보고서');
    const [s, e] = hit.highlights[0];
    expect(hit.snippet.slice(s, e).normalize('NFC')).toBe('보고서');
  });

  it('matches a decomposed query against composed text', () => {
    expect(run('보고서', '보고서'.normalize('NFD')).totalMatches).toBe(1);
  });

  it('keeps Korean particles matching by default and drops them for whole words', () => {
    expect(run('매니저로 일했다', '매니저').totalMatches).toBe(1);
    expect(run('매니저로 일했다', '매니저', { wholeWord: true }).totalMatches).toBe(0);
    expect(run('매니저 회의', '매니저', { wholeWord: true }).totalMatches).toBe(1);
    expect(run('cat concat cat_x (cat)', 'cat', { wholeWord: true }).totalMatches).toBe(2);
  });

  it('does not match inside image references or base64 images', () => {
    const hash = 'abcdef0123456789abcdef0123456789';
    expect(run(`![a](printmd-image:${hash})`, 'abcdef').totalMatches).toBe(0);
    expect(run('![a](data:image/png;base64,QUJDREVGabc=)', 'abc').totalMatches).toBe(0);
    expect(run(`![abc](printmd-image:${hash})`, 'abc').totalMatches).toBe(1);
  });

  it('handles Windows line endings', () => {
    const { documents } = run('one\r\nfoo\r\n', 'foo');
    expect(documents[0].lines[0]).toMatchObject({ line: 1, column: 0, snippet: 'foo' });
  });

  it('clips long lines around the match without splitting emoji', () => {
    const line = `${'😀'.repeat(30)} needle ${'x'.repeat(200)}`;
    const [hit] = run(line, 'needle').documents[0].lines;
    expect(hit.clippedStart).toBe(true);
    expect(hit.clippedEnd).toBe(true);
    expect(hit.snippet.charCodeAt(0)).not.toBeGreaterThanOrEqual(0xdc00);
    const [s, e] = hit.highlights[0];
    expect(hit.snippet.slice(s, e)).toBe('needle');
  });

  it('caps lines per document but counts every match', () => {
    const content = Array.from({ length: MAX_LINES_PER_DOCUMENT + 10 }, () => 'hit').join('\n');
    const result = run(content, 'hit');
    expect(result.documents[0].lines).toHaveLength(MAX_LINES_PER_DOCUMENT);
    expect(result.documents[0].hiddenLines).toBe(10);
    expect(result.totalMatches).toBe(MAX_LINES_PER_DOCUMENT + 10);
    expect(result.truncated).toBe(true);
  });

  it('lists a document whose name matches even if its text does not', () => {
    const result = searchDocuments([source('nothing here', { name: '회의록' })], '회의', defaults);
    expect(result.documents[0]).toMatchObject({ nameMatch: true, matchCount: 0, lines: [] });
  });

  it('orders the active tab, then open tabs, then recent documents', () => {
    const sources = [
      source('x', { key: 'old', updatedAt: 1 }),
      source('x', { key: 'new', updatedAt: 5 }),
      source('x', { key: 'open', tabId: 't1', updatedAt: 0 }),
      source('x', { key: 'active', tabId: 't2', isActive: true, updatedAt: 0 }),
    ];
    const keys = searchDocuments(sources, 'x', defaults).documents.map((d) => d.source.key);
    expect(keys).toEqual(['active', 'open', 'new', 'old']);
  });
});
