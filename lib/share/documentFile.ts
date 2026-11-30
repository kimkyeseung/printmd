/**
 * The printmd document file: a document and the styles it was written with,
 * as JSON. It is how a document too large for a share link is passed on with
 * its look intact; opening it in printmd restores both.
 */
import type { GlobalStyles, StyleSnapshot } from '@/types/style';
import { defaultStyles } from '@/lib/themes/presets';
import { migrateLegacyCodeStyles, ELEMENT_STYLES_VERSION } from '@/lib/themes/migrateElementStyles';

const FILE_TYPE = 'printmd-document';
const FILE_VERSION = 1;

/** File name suffix, so the file says what opens it. */
export const DOCUMENT_FILE_EXTENSION = '.printmd.json';

interface DocumentFileData {
  type: typeof FILE_TYPE;
  version: number;
  title: string;
  content: string;
  styles?: StyleSnapshot & {
    /** Element-styles shape version, as in custom themes. */
    elementStylesVersion: number;
  };
}

export interface DocumentFileContents {
  title: string;
  content: string;
  styles?: StyleSnapshot;
}

/** Thrown for JSON that is not a printmd document file. */
export class DocumentFileError extends Error {
  constructor(message = 'Not a printmd document file') {
    super(message);
    this.name = 'DocumentFileError';
  }
}

export function serializeDocumentFile({ title, content, styles }: DocumentFileContents): string {
  const data: DocumentFileData = {
    type: FILE_TYPE,
    version: FILE_VERSION,
    title,
    content,
    ...(styles && { styles: { ...styles, elementStylesVersion: ELEMENT_STYLES_VERSION } }),
  };
  return JSON.stringify(data, null, 2);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function objectOrEmpty<T>(value: unknown): T {
  return (isObject(value) ? value : {}) as T;
}

/**
 * Keep only the settings shaped like the defaults. The preview reads some of
 * them without checks (`padding.top`), and the store saves whatever it gets,
 * so one bad value in a hand-edited file would break every page load. Settings
 * left out fall back to the defaults when the snapshot is applied.
 */
function cleanGlobalStyles(value: Record<string, unknown>): Partial<GlobalStyles> {
  const defaults = defaultStyles as unknown as Record<string, unknown>;
  const clean: Record<string, unknown> = {};
  for (const [key, setting] of Object.entries(value)) {
    const fallback = defaults[key];
    const fits = fallback === undefined
      // Optional settings without a default, such as the code theme, are names.
      ? typeof setting === 'string'
      : isObject(fallback)
        ? isObject(setting) && Object.keys(fallback).every((k) => typeof setting[k] === typeof fallback[k])
        : typeof setting === typeof fallback;
    if (fits) clean[key] = setting;
  }
  return clean as Partial<GlobalStyles>;
}

export function parseDocumentFile(text: string): DocumentFileContents {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new DocumentFileError();
  }
  if (!isObject(data) || data.type !== FILE_TYPE || typeof data.content !== 'string') {
    throw new DocumentFileError();
  }

  const title = typeof data.title === 'string' ? data.title : '';
  const styles = data.styles;
  if (!isObject(styles) || !isObject(styles.globalStyles)) {
    return { title, content: data.content };
  }

  const elementStyles = objectOrEmpty<StyleSnapshot['elementStyles']>(styles.elementStyles);
  const version = typeof styles.elementStylesVersion === 'number' ? styles.elementStylesVersion : 1;
  return {
    title,
    content: data.content,
    styles: {
      globalStyles: cleanGlobalStyles(styles.globalStyles),
      listStyles: objectOrEmpty(styles.listStyles),
      headingStyles: objectOrEmpty(styles.headingStyles),
      elementStyles: version < ELEMENT_STYLES_VERSION
        ? migrateLegacyCodeStyles(elementStyles) ?? {}
        : elementStyles,
    },
  };
}
