/**
 * Find text across documents: the engine behind the find panel.
 *
 * It searches the Markdown source line by line, so every hit is a source line
 * and column the editor can jump to. Text and query are compared after
 * Unicode NFC normalization, because a file made on a Mac can hold Hangul as
 * decomposed jamo (NFD): "보고서" typed on the keyboard would otherwise never
 * match it. Hits are reported in the source's own positions.
 *
 * Pure functions, no DOM or stores: easy to test, and to move to a worker if
 * the documents ever outgrow the main thread.
 */

/** One text to search: a saved document or an open tab. */
export interface SearchSource {
  /** Stable key for lists: the document id, or `tab:<id>` for an unsaved tab. */
  key: string;
  documentId: string | null;
  /** The tab it is open in, if any. */
  tabId: string | null;
  /** Display name; null for a draft with no name yet. */
  name: string | null;
  /** Folder names from the top, joined with "/"; '' at the root. */
  folderPath: string;
  content: string;
  /** Open in a tab with changes that are not saved. */
  isDirty: boolean;
  /** The tab on screen. */
  isActive: boolean;
  updatedAt: number;
}

export interface SearchOptions {
  caseSensitive: boolean;
  /** Only where the match is not inside a longer word. */
  wholeWord: boolean;
}

/** A line with at least one match. */
export interface LineHit {
  /** 0-based source line. */
  line: number;
  /** The first match on the line, in source positions: where to jump. */
  column: number;
  length: number;
  /** A slice of the line around the first match. */
  snippet: string;
  /** Matches within `snippet`, as [start, end) offsets into it. */
  highlights: [number, number][];
  /** The snippet starts / ends mid-line. */
  clippedStart: boolean;
  clippedEnd: boolean;
}

export interface DocumentHits {
  source: SearchSource;
  /** The name contains the query. */
  nameMatch: boolean;
  /** Every match in the content, also those past the line limit. */
  matchCount: number;
  /** At most MAX_LINES_PER_DOCUMENT lines. */
  lines: LineHit[];
  /** Lines with matches left out by the limits. */
  hiddenLines: number;
}

export interface SearchResult {
  documents: DocumentHits[];
  /** Every match in every document's content. */
  totalMatches: number;
  /** Some lines were left out by the limits. */
  truncated: boolean;
}

export const MAX_LINES_PER_DOCUMENT = 50;
export const MAX_LINES_TOTAL = 1000;
/** Characters of context kept before the first match in a snippet. */
const SNIPPET_BEFORE = 20;
const SNIPPET_LENGTH = 120;

/**
 * Text that is never worth a hit: references to images stored in this
 * browser, and images inlined as base64. Masked out before matching.
 */
const NOISE_RE = /printmd-image:[0-9a-f]{32}|data:[\w.+-]+\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g;

/** Characters that join the character before them when composed: marks and Hangul medial/final jamo. */
const CONTINUATION_RE = /[\p{M}ᅠ-ᇿힰ-퟿]/u;
const WORD_CHAR_RE = /[\p{L}\p{N}_]/u;

/** Text prepared for matching, with a way back to source positions. */
interface Folded {
  text: string;
  /** Source position of each folded position, with one extra entry for the end. */
  toSource: number[] | null;
}

function foldQuery(query: string, caseSensitive: boolean): string {
  const nfc = query.normalize('NFC');
  return caseSensitive ? nfc : nfc.toLowerCase();
}

/**
 * NFC-normalize (and lowercase) a line. The common case keeps every position,
 * and then `toSource` is null; otherwise the line is folded one cluster at a
 * time (a character and the marks or jamo after it), so every folded
 * position maps to the start of its cluster in the source.
 */
function foldLine(line: string, caseSensitive: boolean): Folded {
  const fold = (s: string) => (caseSensitive ? s.normalize('NFC') : s.normalize('NFC').toLowerCase());
  const quick = fold(line);
  if (quick.length === line.length && line.normalize('NFC') === line) return { text: quick, toSource: null };

  let text = '';
  const toSource: number[] = [];
  const chars = Array.from(line);
  let at = 0;
  for (let i = 0; i < chars.length; ) {
    let cluster = chars[i];
    let j = i + 1;
    while (j < chars.length && CONTINUATION_RE.test(chars[j])) cluster += chars[j++];
    const folded = fold(cluster);
    for (let k = 0; k < folded.length; k++) toSource.push(at);
    text += folded;
    at += cluster.length;
    i = j;
  }
  toSource.push(at);
  return { text, toSource };
}

/** Source position of a folded position; an end position maps to the end of its cluster. */
function sourceAt(folded: Folded, position: number, isEnd: boolean): number {
  const map = folded.toSource;
  if (!map) return position;
  if (!isEnd) return map[position];
  // The end of a match is the start of the next cluster.
  const start = map[position - 1];
  let next = position;
  while (next < map.length - 1 && map[next] === start) next++;
  return map[next];
}

/** Replace noise with spaces of the same length, so positions do not move. */
function maskNoise(text: string): string {
  return text.includes('printmd-image:') || text.includes(';base64,')
    ? text.replace(NOISE_RE, (m) => ' '.repeat(m.length))
    : text;
}

function isWordAt(text: string, position: number): boolean {
  if (position < 0 || position >= text.length) return false;
  // A low surrogate belongs to the character before it.
  const code = text.charCodeAt(position);
  const start = code >= 0xdc00 && code <= 0xdfff && position > 0 ? position - 1 : position;
  return WORD_CHAR_RE.test(String.fromCodePoint(text.codePointAt(start)!));
}

function charBefore(text: string, position: number): number {
  const code = text.charCodeAt(position - 1);
  return code >= 0xdc00 && code <= 0xdfff && position > 1 ? position - 2 : position - 1;
}

/** [start, end) of every match in a folded line, in folded positions. */
function matchesIn(text: string, needle: string, wholeWord: boolean): [number, number][] {
  const found: [number, number][] = [];
  for (let at = text.indexOf(needle); at !== -1; ) {
    const end = at + needle.length;
    if (!wholeWord || (!isWordAt(text, charBefore(text, at)) && !isWordAt(text, end))) {
      found.push([at, end]);
      at = text.indexOf(needle, end);
    } else {
      at = text.indexOf(needle, at + 1);
    }
  }
  return found;
}

/** Keep a cut off the middle of a surrogate pair. */
function safeCut(text: string, position: number): number {
  const code = text.charCodeAt(position);
  return code >= 0xdc00 && code <= 0xdfff ? position - 1 : position;
}

function makeSnippet(line: string, matches: [number, number][]): Omit<LineHit, 'line' | 'column' | 'length'> {
  const [firstStart] = matches[0];
  // Leading indentation says nothing; start at the text when the match allows.
  const indent = line.search(/\S|$/);
  let start = Math.max(Math.min(indent, firstStart), firstStart - SNIPPET_BEFORE);
  start = safeCut(line, start);
  let end = Math.min(line.length, start + SNIPPET_LENGTH);
  if (end < line.length) end = safeCut(line, end);
  const snippet = line.slice(start, end);
  const highlights = matches
    .filter(([s, e]) => e > start && s < end)
    .map(([s, e]) => [Math.max(s, start) - start, Math.min(e, end) - start] as [number, number]);
  return { snippet, highlights, clippedStart: start > indent, clippedEnd: end < line.length };
}

/** Search one text; null when nothing in it matches. */
function searchSource(
  source: SearchSource,
  needle: string,
  options: SearchOptions,
  lineBudget: number,
): DocumentHits | null {
  const name = source.name ?? '';
  const nameMatch = needle.length > 0 && matchesIn(foldLine(name, options.caseSensitive).text, needle, options.wholeWord).length > 0;

  const lines: LineHit[] = [];
  let matchCount = 0;
  let hiddenLines = 0;
  const rawLines = source.content.split('\n');
  const limit = Math.min(MAX_LINES_PER_DOCUMENT, lineBudget);
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].endsWith('\r') ? rawLines[i].slice(0, -1) : rawLines[i];
    const folded = foldLine(line, options.caseSensitive);
    const found = matchesIn(maskNoise(folded.text), needle, options.wholeWord);
    if (found.length === 0) continue;
    matchCount += found.length;
    if (lines.length >= limit) {
      hiddenLines++;
      continue;
    }
    const inSource = found.map(([s, e]) => [sourceAt(folded, s, false), sourceAt(folded, e, true)] as [number, number]);
    const [column, end] = inSource[0];
    lines.push({ line: i, column, length: end - column, ...makeSnippet(line, inSource) });
  }

  if (matchCount === 0 && !nameMatch) return null;
  return { source, nameMatch, matchCount, lines, hiddenLines };
}

/**
 * The tab on screen first, then other open tabs, then the most recently
 * changed documents.
 */
export function compareSources(a: SearchSource, b: SearchSource): number {
  if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
  const aOpen = a.tabId !== null;
  const bOpen = b.tabId !== null;
  if (aOpen !== bOpen) return aOpen ? -1 : 1;
  return b.updatedAt - a.updatedAt;
}

export function searchDocuments(sources: SearchSource[], query: string, options: SearchOptions): SearchResult {
  const needle = foldQuery(query, options.caseSensitive);
  const empty: SearchResult = { documents: [], totalMatches: 0, truncated: false };
  if (!needle.trim()) return empty;

  const documents: DocumentHits[] = [];
  let totalMatches = 0;
  let shownLines = 0;
  let truncated = false;
  for (const source of [...sources].sort(compareSources)) {
    const hits = searchSource(source, needle, options, MAX_LINES_TOTAL - shownLines);
    if (!hits) continue;
    documents.push(hits);
    totalMatches += hits.matchCount;
    shownLines += hits.lines.length;
    if (hits.hiddenLines > 0) truncated = true;
  }
  return { documents, totalMatches, truncated };
}
