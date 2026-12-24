import type { Document, Folder } from '@/stores/documentsStore';

/**
 * Links from one saved document to another, written the way Markdown files
 * link to each other on disk: `[Style](<Styling.md>)`, `[Notes](../notes/todo.md#today)`.
 *
 * A document's name has no extension, so a link's `.md` (or `.markdown`,
 * `.txt`) is optional. The path is followed from the linking document's
 * folder through the sidebar's folders; when that finds nothing, a document
 * with that name anywhere is used, as long as only one has it. That way links
 * still work after a document is moved, or when they were written as bare
 * names the way Obsidian writes them.
 */

/** Extensions a link may give a document; the document's name has none. */
const DOCUMENT_EXTENSION_RE = /\.(md|markdown|mdown|mkd|mkdn|txt)$/i;

/** A URL scheme such as `https:` or `mailto:`. */
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

export interface DocumentLink {
  /** The path's parts, decoded: `['..', 'notes', 'todo.md']`. */
  segments: string[];
  /** The heading to show, decoded and without `#`; `''` for none. */
  hash: string;
}

function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    // Keep it as written: a stray % is a valid character in a name.
    return part;
  }
}

/**
 * The document path in a link's href, or null for links that leave the
 * document list: web and mail links, absolute paths and in-page `#anchors`.
 * The href may be percent-encoded, as Markdown renders it.
 */
export function parseDocumentLink(href: string): DocumentLink | null {
  const raw = href.trim();
  if (!raw || raw.startsWith('#') || raw.startsWith('/') || raw.startsWith('\\') || SCHEME_RE.test(raw)) return null;
  const hashAt = raw.indexOf('#');
  const hash = hashAt === -1 ? '' : decode(raw.slice(hashAt + 1));
  const path = (hashAt === -1 ? raw : raw.slice(0, hashAt)).replace(/\?.*$/, '');
  const segments = path.replace(/\\/g, '/').split('/').map(decode);
  const name = segments[segments.length - 1].trim();
  if (!name || name === '.' || name === '..') return null;
  return { segments, hash };
}

/** The name a link gives its document, for messages: `../notes/todo.md` → `todo`. */
export function linkedDocumentName(link: DocumentLink): string {
  return link.segments[link.segments.length - 1].trim().replace(DOCUMENT_EXTENSION_RE, '');
}

const normalize = (name: string) => name.normalize('NFC').trim();

/**
 * The documents among `candidates` that `name` refers to: those with exactly
 * that name (with or without its extension), or failing that, the same name
 * in another case, as on Windows and macOS.
 */
function documentsNamed<T extends Pick<Document, 'name'>>(candidates: T[], name: string): T[] {
  const written = normalize(name);
  const wanted = new Set([written, normalize(written.replace(DOCUMENT_EXTENSION_RE, ''))]);
  const exact = candidates.filter((doc) => wanted.has(normalize(doc.name)));
  if (exact.length > 0) return exact;
  const lower = new Set([...wanted].map((w) => w.toLowerCase()));
  return candidates.filter((doc) => lower.has(normalize(doc.name).toLowerCase()));
}

export interface DocumentTree {
  documents: Document[];
  folders: Folder[];
}

/** The folder a path's folder parts lead to (null is the top level), or undefined when one is missing. */
function followFolders(segments: string[], fromFolderId: string, folders: Folder[]): string | null | undefined {
  let current: string | null = fromFolderId === 'root' ? null : fromFolderId;
  for (const part of segments) {
    if (part === '' || part === '.') continue;
    const here: string | null = current;
    if (part === '..') {
      if (here === null) return undefined;
      current = folders.find((f) => f.id === here)?.parentId ?? null;
      continue;
    }
    const wanted = normalize(part);
    const next = folders.find((f) => f.parentId === here && normalize(f.name) === wanted)
      ?? folders.find((f) => f.parentId === here && normalize(f.name).toLowerCase() === wanted.toLowerCase());
    if (!next) return undefined;
    current = next.id;
  }
  return current;
}

/**
 * The document a link in a document in `fromFolderId` ('root' for the top
 * level) points at, with the heading to show; null when the href is not a
 * link to a document or no document matches.
 */
export function resolveDocumentLink(
  href: string,
  fromFolderId: string,
  { documents, folders }: DocumentTree,
): { document: Document; hash: string } | null {
  const link = parseDocumentLink(href);
  if (!link) return null;
  const name = link.segments[link.segments.length - 1];

  const folderId = followFolders(link.segments.slice(0, -1), fromFolderId, folders);
  if (folderId !== undefined) {
    const inFolder = documents.filter((doc) => doc.folderId === (folderId ?? 'root'));
    const [found] = documentsNamed(inFolder, name);
    if (found) return { document: found, hash: link.hash };
  }

  const anywhere = documentsNamed(documents, name);
  return anywhere.length === 1 ? { document: anywhere[0], hash: link.hash } : null;
}
