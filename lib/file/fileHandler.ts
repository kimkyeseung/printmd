import type { StyleSnapshot } from '@/types/style';
import { parseDocumentFile } from '@/lib/share/documentFile';

export interface FileInfo {
  name: string;
  content: string;
  size: number;
  lastModified: number;
  /** Set when the content was converted from another format. */
  convertedFrom?: 'hwpx' | 'hwp';
  /** Images left out during conversion. */
  skippedImages?: number;
  /** Tab title the file carries, which wins over its name (printmd files). */
  title?: string;
  /** Styles to restore along with the document (printmd files). */
  styles?: StyleSnapshot;
}

const MARKDOWN_EXTENSIONS = ['.md', '.markdown', '.mdown', '.mkd', '.mkdn', '.txt'];

/** Every kind of file readFile opens, for a file input's `accept`. */
export const OPENABLE_FILE_TYPES = [...MARKDOWN_EXTENSIONS, '.hwp', '.hwpx', '.json'].join(',');

/** What the editor's file picker takes: openable files, plus zips of them (see zipImport). */
export const IMPORTABLE_FILE_TYPES = `${OPENABLE_FILE_TYPES},.zip`;

export class UnsupportedFileError extends Error {
  constructor(public readonly fileName: string) {
    super(`Unsupported file: ${fileName}`);
    this.name = 'UnsupportedFileError';
  }
}

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        resolve(content);
      } else {
        reject(new Error('Failed to read file as text'));
      }
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    reader.readAsText(file);
  });
}

export async function readFile(file: File): Promise<FileInfo> {
  const meta = { name: file.name, size: file.size, lastModified: file.lastModified };

  if (isPrintmdFile(file)) {
    // Throws DocumentFileError for JSON that isn't a printmd document.
    const { title, content, styles } = parseDocumentFile(await readText(file));
    return { ...meta, content, title: title || undefined, styles };
  }

  const hangulFormat = isHwpxFile(file) ? 'hwpx' : isHwpFile(file) ? 'hwp' : null;
  if (hangulFormat) {
    // Loaded on demand so the converters stay out of the editor's first load.
    const { importHwpxFile, importHwpFile } = await import('@/lib/import');
    const convert = hangulFormat === 'hwpx' ? importHwpxFile : importHwpFile;
    const { markdown, skippedImages } = await convert(file);
    return { ...meta, content: markdown, convertedFrom: hangulFormat, skippedImages };
  }
  if (!isMarkdownFile(file)) throw new UnsupportedFileError(file.name);

  return { ...meta, content: await readText(file) };
}

export function isMarkdownFile(file: File): boolean {
  const fileName = file.name.toLowerCase();
  return MARKDOWN_EXTENSIONS.some((ext) => fileName.endsWith(ext));
}

/** A zip of documents and images, imported like a folder. */
export function isZipFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.zip');
}

export function isHwpxFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.hwpx');
}

/** Legacy binary HWP 5.0. */
export function isHwpFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.hwp');
}

/**
 * A printmd file: a document saved with its styles. Any .json counts, since
 * a browser renames a repeat download to `name.printmd (1).json`; what isn't
 * a printmd document is turned away when it's read.
 */
export function isPrintmdFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.json');
}

/** Files whose text becomes a document: what folder imports take. */
export function isSupportedFile(file: File): boolean {
  return isMarkdownFile(file) || isHwpxFile(file) || isHwpFile(file);
}

/**
 * Files that open in a tab. Printmd files are left out of folder imports:
 * a dropped project's package.json is not a document.
 */
export function canOpenFile(file: File): boolean {
  return isSupportedFile(file) || isPrintmdFile(file);
}

/** Tab title for an opened file: its name without the extension. */
export function fileTitle(name: string): string {
  return name.replace(/(\.printmd\.json|\.(md|markdown|mdown|mkd|mkdn|txt|hwpx|hwp|json))$/i, '');
}
