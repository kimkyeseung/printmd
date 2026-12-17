import { describe, it, expect, beforeEach } from 'vitest';
import { existsSync } from 'fs';
import path from 'path';
import { WELCOME_FOLDERS, WELCOME_SEEDED_KEY, seedWelcomeFolder, type WelcomeTarget } from '..';
import { DEFAULT_CONTENT } from '@/lib/editor/defaultContent';
import { parseMarkdown } from '@/lib/markdown/parser';
import { locales } from '@/lib/i18n/config';
import { parseDocumentLink, resolveDocumentLink } from '@/lib/documents/documentLinks';
import type { Document, Folder } from '@/stores/documentsStore';

/** Every href of a rendered link, as the preview's click handler sees it. */
function hrefs(markdown: string): string[] {
  return [...parseMarkdown(markdown).matchAll(/<a\s[^>]*?href="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
}

/** The welcome folder as the sidebar would hold it. */
function savedFolder(locale: (typeof locales)[number]) {
  const folders: Folder[] = [{ id: 'welcome', name: WELCOME_FOLDERS[locale].name, parentId: null }];
  const documents: Document[] = WELCOME_FOLDERS[locale].documents.map((d, i) => ({
    id: String(i),
    name: d.name,
    content: d.content,
    folderId: 'welcome',
    createdAt: 0,
    updatedAt: 0,
  }));
  return { folders, documents };
}

describe('WELCOME_FOLDERS', () => {
  it.each(locales)('%s starts with the tour and names each document once', (locale) => {
    const { documents } = WELCOME_FOLDERS[locale];
    expect(documents[0].content).toBe(DEFAULT_CONTENT[locale]);
    expect(documents).toHaveLength(WELCOME_FOLDERS.ko.documents.length);
    expect(new Set(documents.map((d) => d.name)).size).toBe(documents.length);
    for (const d of documents) expect(d.content, d.name).not.toContain('${');
  });

  it('has the same structure in every locale', () => {
    const shape = (md: string) => (md.match(/^#{1,6} |^> \[!|^```|^\|:?-/gm) ?? []).join('');
    WELCOME_FOLDERS.ko.documents.forEach((ko, i) => {
      for (const locale of locales) {
        expect(shape(WELCOME_FOLDERS[locale].documents[i].content), `${locale} #${i}`).toBe(shape(ko.content));
      }
    });
  });

  it.each(locales)('%s: every link to a document finds it, and its heading', (locale) => {
    const tree = savedFolder(locale);
    for (const from of tree.documents) {
      for (const href of hrefs(from.content)) {
        if (!parseDocumentLink(href)) continue;
        const target = resolveDocumentLink(href, from.folderId, tree);
        expect(target, `${from.name} → ${decodeURI(href)}`).not.toBeNull();
        if (target!.hash) {
          expect(parseMarkdown(target!.document.content), `${from.name} → ${decodeURI(href)}`).toContain(
            `id="${target!.hash}"`,
          );
        }
      }
    }
  });

  it.each(locales)('%s: the tour links to every other document, and each links back', (locale) => {
    const tree = savedFolder(locale);
    const [tour, ...rest] = tree.documents;
    const linked = (from: Document) =>
      new Set(hrefs(from.content).map((h) => resolveDocumentLink(h, from.folderId, tree)?.document.id));
    const fromTour = linked(tour);
    for (const d of rest) {
      expect(fromTour.has(d.id), d.name).toBe(true);
      expect(linked(d).size, d.name).toBeGreaterThan(0);
    }
  });

  it.each(locales)('%s: the tour shows the sample cat', (locale) => {
    expect(DEFAULT_CONTENT[locale]).toContain('](/welcome/cat.jpg)');
    expect(existsSync(path.join(process.cwd(), 'public/welcome/cat.jpg'))).toBe(true);
  });

  it.each(locales)('%s: every document that shows the cat photo credits it', (locale) => {
    for (const d of WELCOME_FOLDERS[locale].documents) {
      if (!d.content.includes('/welcome/cat.jpg')) continue;
      expect(d.content, d.name).toContain('(https://unsplash.com/@dkomow)');
      expect(d.content, d.name).toContain('(https://unsplash.com/photos/yyiF1GV5QZk)');
    }
  });
});

describe('seedWelcomeFolder', () => {
  let storage: Map<string, string>;
  const store = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v) };

  function target(existing: { documents?: unknown[]; folders?: unknown[] } = {}) {
    const created = { folders: [] as { name: string; parentId: string | null }[], documents: [] as { name: string; folderId: string }[] };
    const t: WelcomeTarget = {
      documents: existing.documents ?? [],
      folders: existing.folders ?? [],
      createFolder: (name, parentId) => {
        created.folders.push({ name, parentId });
        return `folder-${created.folders.length}`;
      },
      saveDocument: (name, _content, folderId) => {
        created.documents.push({ name, folderId });
        return `doc-${created.documents.length}`;
      },
    };
    return { t, created };
  }

  beforeEach(() => {
    storage = new Map();
  });

  it('adds the folder with every document the first time, and returns the tour', () => {
    const { t, created } = target();
    expect(seedWelcomeFolder('ko', t, store)).toBe('doc-1');
    expect(created.folders).toEqual([{ name: 'printmd 시작하기', parentId: null }]);
    expect(created.documents.map((d) => d.name)).toEqual(WELCOME_FOLDERS.ko.documents.map((d) => d.name));
    expect(created.documents.every((d) => d.folderId === 'folder-1')).toBe(true);
    expect(storage.get(WELCOME_SEEDED_KEY)).toBe('1');
  });

  it('adds it only once', () => {
    seedWelcomeFolder('en', target().t, store);
    const { t, created } = target();
    expect(seedWelcomeFolder('en', t, store)).toBeNull();
    expect(created.folders).toHaveLength(0);
  });

  it('leaves someone who already keeps documents alone', () => {
    const { t, created } = target({ documents: [{}] });
    expect(seedWelcomeFolder('ko', t, store)).toBeNull();
    expect(created.documents).toHaveLength(0);
    // ...for good, even after they delete everything.
    expect(seedWelcomeFolder('ko', target().t, store)).toBeNull();
  });

  it('does nothing when storage is off', () => {
    const { t, created } = target();
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => {} };
    expect(seedWelcomeFolder('ko', t, broken)).toBeNull();
    expect(created.folders).toHaveLength(0);
  });
});
