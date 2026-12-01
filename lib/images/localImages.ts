/**
 * Images the user added from their computer, kept in this browser.
 *
 * Documents live in localStorage, which holds a few MB at most, so image
 * bytes go to IndexedDB instead and the Markdown carries only a short
 * reference: `![photo](printmd-image:3f9a…)`. The preview, slides and print
 * swap the reference for the stored image (see `resolveLocalImagesInHtml`);
 * a .md download packs the files next to the document in a zip.
 *
 * The id is a hash of the bytes, so adding the same picture twice stores it once.
 */

export const LOCAL_IMAGE_SCHEME = 'printmd-image:';

/** Ids are the first 32 hex digits of the image's SHA-256. */
const ID_RE = /^[0-9a-f]{32}$/;
const REFERENCE_RE = /printmd-image:([0-9a-f]{32})/g;

export interface LocalImage {
  id: string;
  /** The original file name, e.g. `screenshot.png`. */
  name: string;
  type: string;
  blob: Blob;
  createdAt: number;
}

export function isLocalImageId(id: string): boolean {
  return ID_RE.test(id);
}

/** `printmd-image:<id>` → id, or null for any other URL. */
export function localImageIdFromUrl(url: string): string | null {
  if (!url.startsWith(LOCAL_IMAGE_SCHEME)) return null;
  const id = url.slice(LOCAL_IMAGE_SCHEME.length);
  return isLocalImageId(id) ? id : null;
}

/** Every local image a document refers to, each once, in order of appearance. */
export function findLocalImageIds(markdown: string): string[] {
  return [...new Set([...markdown.matchAll(REFERENCE_RE)].map((m) => m[1]))];
}

/** Markdown for an added image: the file name (without extension) as alt text. */
export function localImageMarkdown(image: Pick<LocalImage, 'id' | 'name'>): string {
  const alt = image.name.replace(/\.[^.]+$/, '').replace(/[[\]\\]/g, '');
  return `![${alt}](${LOCAL_IMAGE_SCHEME}${image.id})`;
}

// --- IndexedDB -----------------------------------------------------------

const DB_NAME = 'printmd-images';
const STORE = 'images';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const request = op(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

async function hashId(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)]
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Store an image file in this browser; resolves to its id. */
export async function saveLocalImage(file: File): Promise<LocalImage> {
  const id = await hashId(file);
  const existing = await getLocalImage(id);
  if (existing) return existing;
  const image: LocalImage = {
    id,
    name: file.name || 'image',
    type: file.type || 'application/octet-stream',
    blob: file,
    createdAt: Date.now(),
  };
  await run('readwrite', (store) => store.put(image));
  return image;
}

export async function getLocalImage(id: string): Promise<LocalImage | undefined> {
  if (!isLocalImageId(id) || typeof indexedDB === 'undefined') return undefined;
  try {
    return await run<LocalImage | undefined>('readonly', (store) => store.get(id));
  } catch {
    return undefined;
  }
}

// --- Display -------------------------------------------------------------

/** One object URL per image for the page's lifetime, shared by every view. */
const urlCache = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

/** The object URL for an image if it's been loaded, else undefined. */
export function cachedLocalImageUrl(id: string): string | undefined {
  return urlCache.get(id);
}

/** Load an image's object URL; null when this browser doesn't have it. */
export function loadLocalImageUrl(id: string): Promise<string | null> {
  const cached = urlCache.get(id);
  if (cached) return Promise.resolve(cached);
  let p = pending.get(id);
  if (!p) {
    p = getLocalImage(id).then((image) => {
      pending.delete(id);
      if (!image) return null;
      const url = URL.createObjectURL(image.blob);
      urlCache.set(id, url);
      return url;
    });
    pending.set(id, p);
  }
  return p;
}

/** Ids referenced by rendered HTML (`<img data-local-image="…">`). */
export function findLocalImageIdsInHtml(html: string): string[] {
  return [...new Set([...html.matchAll(/data-local-image="([0-9a-f]{32})"/g)].map((m) => m[1]))];
}

/**
 * Point each `<img data-local-image="id">` in sanitized HTML at the image's
 * object URL, for those already loaded. The URLs are ours (blob: from
 * URL.createObjectURL), so adding them after sanitizing is safe.
 */
export function resolveLocalImagesInHtml(html: string, urls: (id: string) => string | undefined = cachedLocalImageUrl): string {
  return html.replace(/data-local-image="([0-9a-f]{32})"/g, (attr, id: string) => {
    const url = urls(id);
    return url ? `${attr} src="${url}"` : attr;
  });
}
