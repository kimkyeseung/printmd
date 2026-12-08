import { unzipSync } from 'fflate';
import { imageTypeOf } from '@/lib/images/relinkImages';
import { isSupportedFile } from './fileHandler';
import { treeFromPaths, type DroppedTree, type PathedFile } from './folderImport';

/** Larger zips are turned away: the whole archive is unpacked in memory. */
export const MAX_ZIP_BYTES = 100 * 1024 * 1024;
/** Cap on what the kept entries unpack to, so a small zip can't fill memory. */
export const MAX_UNZIPPED_BYTES = 300 * 1024 * 1024;

export class ZipTooLargeError extends Error {
  constructor() {
    super('Zip is too large to open');
    this.name = 'ZipTooLargeError';
  }
}

/**
 * Zips made without the UTF-8 flag store names in the maker's code page;
 * fflate reads those bytes as Latin-1. Windows' built-in zip in Korean uses
 * CP949, so bytes that aren't valid UTF-8 are read as that.
 */
export function fixZipName(name: string): string {
  // Already decoded as UTF-8 (has characters above Latin-1), or plain ASCII.
  if (/[^\x00-\xff]/.test(name) || !/[\x80-\xff]/.test(name)) return name;
  const bytes = Uint8Array.from(name, (c) => c.charCodeAt(0));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    try {
      return new TextDecoder('euc-kr').decode(bytes);
    } catch {
      return name;
    }
  }
}

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** Entries worth unpacking: documents and images, minus the folders macOS adds. */
function isWanted(path: string): boolean {
  if (path.endsWith('/') || path.startsWith('__MACOSX/')) return false;
  const name = baseName(path);
  return imageTypeOf(name) !== null || isSupportedFile(new File([], name));
}

/**
 * Unpack a zip into the tree a folder drop gives. When the zip holds one
 * folder with everything inside, that folder is the tree; otherwise its
 * contents go in a folder named after the zip, so loose files don't scatter
 * across the sidebar.
 */
export async function readZip(file: File): Promise<DroppedTree> {
  if (file.size > MAX_ZIP_BYTES) throw new ZipTooLargeError();
  const bytes = new Uint8Array(await file.arrayBuffer());

  let unpacked = 0;
  let tooLarge = false;
  const entries = unzipSync(bytes, {
    filter: (entry) => {
      if (!isWanted(fixZipName(entry.name))) return false;
      unpacked += entry.originalSize;
      if (unpacked > MAX_UNZIPPED_BYTES) tooLarge = true;
      return !tooLarge;
    },
  });
  if (tooLarge) throw new ZipTooLargeError();

  const files: PathedFile[] = Object.entries(entries).map(([rawPath, data]) => {
    const path = fixZipName(rawPath).replace(/\\/g, '/');
    const name = baseName(path);
    return { path, file: new File([data as BlobPart], name, { type: imageTypeOf(name) ?? '' }) };
  });

  const tree = treeFromPaths(files);
  if (tree.files.length > 0 || tree.folders.length > 1) {
    const name = file.name.replace(/\.zip$/i, '') || 'zip';
    return { folders: [{ name, folders: tree.folders, files: tree.files }], files: [], unreadable: 0 };
  }
  return tree;
}
