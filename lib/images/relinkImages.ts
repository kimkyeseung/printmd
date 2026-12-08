import { LOCAL_IMAGE_SCHEME } from './localImages';

/** Image files a folder or zip import keeps, by extension, with the type a blob URL needs. */
export const IMAGE_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  bmp: 'image/bmp',
};

/** The image type for a file name, or null when it isn't an image. */
export function imageTypeOf(name: string): string | null {
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  return IMAGE_TYPES[ext] ?? null;
}

/**
 * Resolve a reference written in a document at `docDir` (e.g. `docs/guide`)
 * to a path inside the imported tree. Null for anything that isn't a plain
 * relative path: web links, data: URLs, absolute paths, anchors, and paths
 * that climb above the imported folder.
 */
export function resolveRelativePath(docDir: string, url: string): string | null {
  let path = url.trim();
  if (path.startsWith('<') && path.endsWith('>')) path = path.slice(1, -1).trim();
  if (!path || /^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('/') || path.startsWith('#')) return null;
  path = path.replace(/[?#].*$/, '');
  try {
    path = decodeURI(path);
  } catch {
    // Keep it as written: a stray % is a valid file name character.
  }
  const parts = docDir ? docDir.split('/') : [];
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (parts.length === 0) return null;
      parts.pop();
    } else {
      parts.push(part);
    }
  }
  return parts.length > 0 ? parts.join('/') : null;
}

/** `![alt](url "title")`, with the URL optionally in <angle brackets>. */
const MARKDOWN_IMAGE_RE = /(!\[[^\]\n]*\]\(\s*)(<[^>\n]+>|[^\s)]+)/g;
/** `<img src="url">` written as HTML. */
const HTML_IMAGE_RE = /(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"'\n]+)\2/gi;
/** `[name]: url` definitions that reference-style images point at. */
const DEFINITION_RE = /^( {0,3}\[[^\]\n]+\]:[ \t]*)(<[^>\n]+>|\S+)/gm;

/**
 * Point a document's relative image references at images saved in this
 * browser, so a folder or zip keeps its pictures once imported. References
 * to images that aren't in the import, and every other link, stay as they are.
 */
export async function relinkImages(
  markdown: string,
  docDir: string,
  findImage: (path: string) => File | undefined,
  saveImage: (file: File) => Promise<{ id: string }>,
  saved: Map<string, Promise<string | null>> = new Map(),
): Promise<string> {
  const urls = new Set<string>();
  for (const m of markdown.matchAll(MARKDOWN_IMAGE_RE)) urls.add(m[2]);
  for (const m of markdown.matchAll(HTML_IMAGE_RE)) urls.add(m[3]);
  for (const m of markdown.matchAll(DEFINITION_RE)) urls.add(m[2]);

  // `saved` is shared across a whole import so each image is stored once.
  const ids = new Map<string, string>();
  for (const url of urls) {
    const path = resolveRelativePath(docDir, url);
    const file = path ? findImage(path) : undefined;
    if (!path || !file) continue;
    let id = saved.get(path);
    if (!id) {
      id = saveImage(file).then((image) => image.id, () => null);
      saved.set(path, id);
    }
    const resolved = await id;
    if (resolved) ids.set(url, `${LOCAL_IMAGE_SCHEME}${resolved}`);
  }
  if (ids.size === 0) return markdown;

  const swap = (url: string) => ids.get(url) ?? url;
  return markdown
    .replace(MARKDOWN_IMAGE_RE, (_, head: string, url: string) => head + swap(url))
    .replace(HTML_IMAGE_RE, (_, head: string, quote: string, url: string) => `${head}${quote}${swap(url)}${quote}`)
    .replace(DEFINITION_RE, (_, head: string, url: string) => head + swap(url));
}
