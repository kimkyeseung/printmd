import { describe, expect, it } from 'vitest';
import { collectOfflineFiles, isOfflineAsset, type ChunkGroupLike } from '../precache';

function group(files: string[], request?: string, children: ChunkGroupLike[] = []): ChunkGroupLike {
  return { getFiles: () => files, origins: request ? [{ request }] : [], childrenIterable: children };
}

describe('collectOfflineFiles', () => {
  it('keeps the editor and its lazy parts, but not Mermaid or other pages', () => {
    const flowchart = group(['static/chunks/flowchart.js'], './flowDiagram.mjs');
    const mermaid = group(['static/chunks/mermaid.js'], 'mermaid', [flowchart]);
    const history = group(['static/chunks/history.js'], '@/components/history/HistoryPanel');
    const files = collectOfflineFiles({
      entrypoints: new Map([
        ['app/[locale]/page', group(['static/chunks/editor.js'], undefined, [mermaid, history])],
        ['app/[locale]/guide/page', group(['static/chunks/guide.js'])],
      ]),
    });
    expect([...files].sort()).toEqual(['static/chunks/editor.js', 'static/chunks/history.js']);
  });

  it('fails the build when the editor entry is missing', () => {
    expect(() => collectOfflineFiles({ entrypoints: new Map() })).toThrow(/editor entry/);
  });
});

describe('isOfflineAsset', () => {
  const files = new Set(['static/chunks/app/[locale]/page-1.js']);

  it.each([
    ['/_next/static/chunks/app/%5Blocale%5D/page-1.js', true],
    ['/_next/static/chunks/app/[locale]/page-1.js', true],
    ['/_next/static/chunks/mermaid.js', false],
    ['/_next/static/media/a-s.p.woff2', true],
    ['/_next/static/media/a-s.woff2', false],
    ['/_next/static/css/a.css', true],
    ['/icon.svg', true],
  ])('%s → %s', (url, kept) => {
    expect(isOfflineAsset(url, files)).toBe(kept);
  });
});
