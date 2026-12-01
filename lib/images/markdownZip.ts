import { zipSync, strToU8, type Zippable } from 'fflate';
import { findLocalImageIds, LOCAL_IMAGE_SCHEME, type LocalImage } from './localImages';

/** Folder the images go in, next to the .md inside the zip. */
export const ZIP_IMAGE_DIR = 'images';

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
};

/**
 * A file name that works in a Markdown link and on every OS: the original
 * name with spaces and reserved characters turned into dashes, and an
 * extension from the type when the name has none.
 */
export function zipImageFileName(image: Pick<LocalImage, 'name' | 'type'>): string {
  const base = image.name
    .replace(/[\s()<>[\]#?%\\/:*"|^`{}]+/g, '-')
    .replace(/-+(\.[^.]+)$/, '$1')
    .replace(/^[-.]+|-+$/g, '') || 'image';
  if (/\.[a-z0-9]+$/i.test(base)) return base;
  return `${base}.${EXTENSIONS[image.type] ?? 'png'}`;
}

function uniqueName(name: string, taken: Set<string>): string {
  if (!taken.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf('.');
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  for (let n = 2; ; n++) {
    const candidate = `${stem}-${n}${ext}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/**
 * The document as a zip: `<title>.md` with its browser-stored images under
 * images/, the references rewritten to those relative paths so the folder
 * opens correctly in other Markdown apps. Images this browser doesn't have
 * keep their reference. Null when the document has no stored images, so the
 * caller can download a plain .md instead.
 */
export async function buildMarkdownZip(
  title: string,
  markdown: string,
  getImage: (id: string) => Promise<LocalImage | undefined>,
): Promise<Uint8Array | null> {
  const ids = findLocalImageIds(markdown);
  if (ids.length === 0) return null;

  // fflate tells files from folders with `instanceof Uint8Array`, so every
  // file's bytes are made with this realm's Uint8Array (TextEncoder's can
  // come from another realm, e.g. jsdom in tests).
  const files: Zippable = {};
  // Images are already compressed; storing them skips pointless work.
  const stored = { level: 0 } as const;
  const taken = new Set<string>();
  const paths = new Map<string, string>();

  for (const id of ids) {
    const image = await getImage(id);
    if (!image) continue;
    const name = uniqueName(zipImageFileName(image), taken);
    taken.add(name.toLowerCase());
    const path = `${ZIP_IMAGE_DIR}/${name}`;
    files[path] = [new Uint8Array(await image.blob.arrayBuffer()), stored];
    paths.set(id, path);
  }
  if (paths.size === 0) return null;

  const rewritten = markdown.replace(
    new RegExp(`${LOCAL_IMAGE_SCHEME}([0-9a-f]{32})`, 'g'),
    (ref, id: string) => paths.get(id) ?? ref,
  );
  files[`${title}.md`] = new Uint8Array(strToU8(rewritten));
  return zipSync(files);
}
