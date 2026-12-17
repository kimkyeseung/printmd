import { describe, it, expect } from 'vitest';
import { linkedDocumentName, parseDocumentLink, resolveDocumentLink } from '../documentLinks';
import type { Document, Folder } from '@/stores/documentsStore';

const doc = (id: string, name: string, folderId: string): Document => ({
  id,
  name,
  content: `# ${name}`,
  folderId,
  createdAt: 0,
  updatedAt: 0,
});

// root ─ Top
//  ├─ Guides ─ Styling, Meeting notes (NFD), Notes
//  │   └─ Archive ─ Notes
//  └─ Other ─ Notes, Only here
const folders: Folder[] = [
  { id: 'guides', name: 'Guides', parentId: null },
  { id: 'archive', name: 'Archive', parentId: 'guides' },
  { id: 'other', name: 'Other', parentId: null },
];
const documents: Document[] = [
  doc('top', 'Top', 'root'),
  doc('styling', 'Styling', 'guides'),
  doc('meeting', '회의록'.normalize('NFD'), 'guides'),
  doc('archived-notes', 'Notes', 'archive'),
  doc('other-notes', 'Notes', 'other'),
  doc('only', 'Only here', 'other'),
];
const tree = { documents, folders };

const resolve = (href: string, from: string) => resolveDocumentLink(href, from, tree)?.document.id ?? null;

describe('parseDocumentLink', () => {
  it.each(['https://printmd.app', 'mailto:a@b.c', 'printmd-image:abc', '#heading', '/ko/guide', '', './folder/', '..'])(
    'leaves %j alone',
    (href) => {
      expect(parseDocumentLink(href)).toBeNull();
    },
  );

  it('decodes the percent-encoded path and heading Markdown renders', () => {
    const href = encodeURI('../스타일 꾸미기.md') + '#' + encodeURIComponent('쪽-나누기');
    expect(parseDocumentLink(href)).toEqual({ segments: ['..', '스타일 꾸미기.md'], hash: '쪽-나누기' });
  });

  it('drops a query and keeps a stray %', () => {
    expect(parseDocumentLink('100%.md?x=1')).toEqual({ segments: ['100%.md'], hash: '' });
  });

  it('names the document without its extension', () => {
    expect(linkedDocumentName(parseDocumentLink('notes/Plan.markdown')!)).toBe('Plan');
  });
});

describe('resolveDocumentLink', () => {
  it('finds a sibling with or without .md, and in another case', () => {
    expect(resolve('Styling.md', 'guides')).toBe('styling');
    expect(resolve('Styling', 'guides')).toBe('styling');
    expect(resolve('./styling.md', 'guides')).toBe('styling');
  });

  it('follows folders down and up', () => {
    expect(resolve('Archive/Notes.md', 'guides')).toBe('archived-notes');
    expect(resolve('../Styling.md', 'archive')).toBe('styling');
    expect(resolve('../../Other/Notes.md', 'archive')).toBe('other-notes');
    expect(resolve('Top.md', 'root')).toBe('top');
  });

  it('matches names whatever their Unicode normalization', () => {
    expect(resolve(encodeURI('회의록.md'), 'guides')).toBe('meeting');
  });

  it('falls back to the only document anywhere with that name', () => {
    expect(resolve('Only here.md', 'guides')).toBe('only');
    expect(resolve('Missing/Top.md', 'other')).toBe('top');
  });

  it('gives up when the name is ambiguous or unknown', () => {
    expect(resolve('Notes.md', 'guides')).toBeNull();
    expect(resolve('Nowhere.md', 'root')).toBeNull();
  });

  it('prefers the document the path leads to over a namesake', () => {
    expect(resolve('Notes.md', 'other')).toBe('other-notes');
  });

  it('returns the heading to show', () => {
    expect(resolveDocumentLink('Styling.md#colors', 'guides', tree)).toEqual({ document: documents[1], hash: 'colors' });
  });

  it('ignores links that are not to documents', () => {
    expect(resolveDocumentLink('https://printmd.app/Styling.md', 'guides', tree)).toBeNull();
  });
});
