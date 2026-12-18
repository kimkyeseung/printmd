import type { Locale } from '@/lib/i18n/config';
import { DEFAULT_CONTENT } from '@/lib/editor/defaultContent';
import { WELCOME_KO } from './ko';
import { WELCOME_EN } from './en';
import { WELCOME_ZH } from './zh';
import { WELCOME_JA } from './ja';

/**
 * The welcome folder: a guide to everything printmd does, saved in the
 * document sidebar the first time printmd opens. Its first document is the
 * tour a first-time visitor sees (DEFAULT_CONTENT); the others go deeper,
 * one area each, and link to one another, so following a link from one
 * document to the next is part of the tour.
 *
 * A link to a sibling is written `[Styling](<Styling.md>)` with the
 * document's name as below. When a feature changes, update its document in
 * every locale; the tests check that each link still finds its document and
 * heading.
 *
 * The sample photo, public/welcome/cat.jpg, is a ginger cat beside a laptop
 * by Daniil Komov (https://unsplash.com/photos/yyiF1GV5QZk), free to use
 * commercially under the Unsplash License (https://unsplash.com/license).
 * It is served from printmd itself, never hotlinked, so saved documents keep
 * it. Every document that shows it carries the credit line under it.
 */

export interface WelcomeDocument {
  name: string;
  content: string;
}

export interface WelcomeFolder {
  name: string;
  /** In sidebar order; the first is the tour. */
  documents: WelcomeDocument[];
}

/** One locale's folder: its name, its tour's name and the documents after it. */
export interface WelcomeContent {
  folder: string;
  tour: string;
  documents: WelcomeDocument[];
}

function folderFor(locale: Locale, content: WelcomeContent): WelcomeFolder {
  return {
    name: content.folder,
    documents: [{ name: content.tour, content: DEFAULT_CONTENT[locale] }, ...content.documents],
  };
}

export const WELCOME_FOLDERS: Record<Locale, WelcomeFolder> = {
  ko: folderFor('ko', WELCOME_KO),
  en: folderFor('en', WELCOME_EN),
  zh: folderFor('zh', WELCOME_ZH),
  ja: folderFor('ja', WELCOME_JA),
};

/** Set in localStorage once the welcome folder has been offered in this browser. */
export const WELCOME_SEEDED_KEY = 'printmd-welcome';

export interface WelcomeTarget {
  documents: readonly unknown[];
  folders: readonly unknown[];
  createFolder: (name: string, parentId: string | null) => string;
  saveDocument: (name: string, content: string, folderId: string) => string;
}

/**
 * Add the welcome folder the first time printmd opens in this browser.
 * Someone who already keeps documents or folders here isn't handed one they
 * didn't ask for, and a folder deleted once doesn't come back. Returns the id
 * of the tour document when the folder was added, else null.
 */
export function seedWelcomeFolder(
  locale: Locale,
  target: WelcomeTarget,
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): string | null {
  try {
    if (storage.getItem(WELCOME_SEEDED_KEY)) return null;
    storage.setItem(WELCOME_SEEDED_KEY, '1');
  } catch {
    // Storage is off (some private windows): nothing saved here would last.
    return null;
  }
  if (target.documents.length > 0 || target.folders.length > 0) return null;

  const folder = WELCOME_FOLDERS[locale];
  const folderId = target.createFolder(folder.name, null);
  const [tourId] = folder.documents.map((doc) => target.saveDocument(doc.name, doc.content, folderId));
  return tourId;
}
