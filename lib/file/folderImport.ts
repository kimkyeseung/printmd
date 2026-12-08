import { fileTitle, isSupportedFile, type FileInfo } from './fileHandler';
import { imageTypeOf, relinkImages } from '@/lib/images/relinkImages';

/** A dropped folder, with the files and subfolders inside it. */
export interface DroppedFolder {
  name: string;
  folders: DroppedFolder[];
  files: File[];
}

/** What was dropped: folders, plus any loose files dropped with them. */
export interface DroppedTree {
  folders: DroppedFolder[];
  files: File[];
  /**
   * Files and folders the browser could not read. On Windows this happens with
   * OneDrive files that are only in the cloud, locked system folders and very
   * long paths; they are skipped so the rest of the folder still comes in.
   */
  unreadable: number;
}

/** Hidden entries such as .git or .DS_Store are never documents. */
function isHidden(name: string): boolean {
  return name.startsWith('.');
}

function entryFile(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject));
}

/** All entries of a directory; readEntries returns them in batches. */
async function readAllEntries(dir: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = dir.createReader();
  const entries: FileSystemEntry[] = [];
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (batch.length === 0) return entries;
    entries.push(...batch);
  }
}

/** Read entries into `tree`'s shape, counting what can't be read instead of failing. */
async function readEntries(
  entries: FileSystemEntry[],
  into: { folders: DroppedFolder[]; files: File[] },
  tree: DroppedTree,
): Promise<void> {
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  for (const entry of sorted) {
    if (isHidden(entry.name)) continue;
    if (entry.isDirectory) {
      const folder: DroppedFolder = { name: entry.name, folders: [], files: [] };
      try {
        await readEntries(await readAllEntries(entry as FileSystemDirectoryEntry), folder, tree);
      } catch (error) {
        console.warn('Could not read folder', entry.fullPath, error);
        tree.unreadable++;
      }
      into.folders.push(folder);
    } else if (entry.isFile) {
      try {
        into.files.push(await entryFile(entry as FileSystemFileEntry));
      } catch (error) {
        console.warn('Could not read file', entry.fullPath, error);
        tree.unreadable++;
      }
    }
  }
}

/**
 * Read a drop that contains at least one folder. Returns null when only files
 * were dropped, so the caller can open them the usual way.
 *
 * Entries must be taken from the DataTransfer before the drop handler awaits
 * anything: the browser empties it once the event is over.
 */
export function readDroppedFolders(dataTransfer: DataTransfer | null): Promise<DroppedTree> | null {
  const items = dataTransfer?.items;
  if (!items) return null;
  const entries: FileSystemEntry[] = [];
  for (const item of Array.from(items)) {
    if (item.kind !== 'file') continue;
    const entry = item.webkitGetAsEntry?.();
    if (entry) entries.push(entry);
  }
  if (!entries.some((e) => e.isDirectory)) return null;

  return (async () => {
    const tree: DroppedTree = { folders: [], files: [], unreadable: 0 };
    // Dropped items keep the order they were dropped in.
    for (const entry of entries) await readEntries([entry], tree, tree);
    return tree;
  })();
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true });

function sortFolder(folder: { folders: DroppedFolder[]; files: File[] }): void {
  folder.folders.sort(byName);
  folder.files.sort(byName);
  folder.folders.forEach(sortFolder);
}

/** A file and its path inside what was picked or unzipped, e.g. `docs/guide/setup.md`. */
export interface PathedFile {
  path: string;
  file: File;
}

/**
 * Build the same tree a folder drop gives from files listed flat with their
 * paths: a folder picker's files, or a zip's entries.
 */
export function treeFromPaths(entries: Iterable<PathedFile>): DroppedTree {
  const tree: DroppedTree = { folders: [], files: [], unreadable: 0 };
  for (const { path, file } of entries) {
    const parts = path.split('/').filter(Boolean);
    if (parts.length === 0 || parts.some(isHidden)) continue;
    let into: { folders: DroppedFolder[]; files: File[] } = tree;
    for (const name of parts.slice(0, -1)) {
      let folder = into.folders.find((f) => f.name === name);
      if (!folder) {
        folder = { name, folders: [], files: [] };
        into.folders.push(folder);
      }
      into = folder;
    }
    into.files.push(file);
  }
  sortFolder(tree);
  return tree;
}

/**
 * The tree a folder picker (`<input webkitdirectory>`) gives: every file is
 * listed flat with its path relative to the picked folder in `webkitRelativePath`.
 */
export function treeFromFileList(files: Iterable<File>): DroppedTree {
  return treeFromPaths(Array.from(files, (file) => ({ path: file.webkitRelativePath || file.name, file })));
}

/** Every file in a tree with its folder path, e.g. `docs/guide` (`''` at the top). */
export function filesWithDirs(tree: DroppedTree): { dir: string; file: File }[] {
  const out: { dir: string; file: File }[] = tree.files.map((file) => ({ dir: '', file }));
  const walk = (folder: DroppedFolder, dir: string) => {
    for (const file of folder.files) out.push({ dir, file });
    for (const sub of folder.folders) walk(sub, `${dir}/${sub.name}`);
  };
  for (const folder of tree.folders) walk(folder, folder.name);
  return out;
}

/**
 * Look up the tree's images by path. Matching ignores case, as Windows and
 * macOS do, so `Images/Photo.PNG` still finds `images/photo.png`.
 */
export function imageFinder(tree: DroppedTree): (path: string) => File | undefined {
  const images = new Map<string, File>();
  for (const { dir, file } of filesWithDirs(tree)) {
    if (imageTypeOf(file.name)) images.set((dir ? `${dir}/${file.name}` : file.name).toLowerCase(), file);
  }
  return (path) => images.get(path.toLowerCase());
}

export interface FolderImportTarget {
  createFolder: (name: string, parentId: string | null) => string;
  saveDocument: (name: string, content: string, folderId: string) => string;
}

export interface FolderImportResult {
  folders: number;
  documents: number;
  /** Files and folders that could not be read, or documents that could not be converted. */
  failed: number;
  /** Files of other types, such as images, that were left out. */
  skipped: number;
}

/** Whether a folder holds a document anywhere inside it. */
function hasDocuments(folder: DroppedFolder): boolean {
  return folder.files.some(isSupportedFile) || folder.folders.some(hasDocuments);
}

/**
 * Add a dropped tree to the document sidebar, keeping its folder structure.
 * Folders with no documents anywhere inside (an images folder, say) are left
 * out rather than added empty.
 */
export async function importDroppedTree(
  tree: DroppedTree,
  target: FolderImportTarget,
  read: (file: File) => Promise<FileInfo>,
  /** Stores an image so documents can show it; without this, image references are left as written. */
  saveImage?: (file: File) => Promise<{ id: string }>,
): Promise<FolderImportResult> {
  const result: FolderImportResult = { folders: 0, documents: 0, failed: tree.unreadable, skipped: 0 };
  const findImage = imageFinder(tree);
  const savedImages = new Map<string, Promise<string | null>>();

  const addFiles = async (files: File[], folderId: string, dir: string) => {
    for (const file of files) {
      if (!isSupportedFile(file)) {
        result.skipped++;
        continue;
      }
      try {
        const info = await read(file);
        const content = saveImage
          ? await relinkImages(info.content, dir, findImage, saveImage, savedImages)
          : info.content;
        target.saveDocument(fileTitle(file.name), content, folderId);
        result.documents++;
      } catch {
        result.failed++;
      }
    }
  };

  const addFolder = async (folder: DroppedFolder, parentId: string | null, dir: string) => {
    if (!hasDocuments(folder)) {
      result.skipped += countFiles(folder);
      return;
    }
    const id = target.createFolder(folder.name, parentId);
    result.folders++;
    for (const sub of folder.folders) await addFolder(sub, id, `${dir}/${sub.name}`);
    await addFiles(folder.files, id, dir);
  };

  for (const folder of tree.folders) await addFolder(folder, null, folder.name);
  await addFiles(tree.files, 'root', '');
  return result;
}

function countFiles(folder: DroppedFolder): number {
  return folder.files.length + folder.folders.reduce((n, f) => n + countFiles(f), 0);
}
