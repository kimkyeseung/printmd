/**
 * Find where something double-clicked in the preview sits in the Markdown
 * source, so the editor can jump there (as Overleaf does from its PDF).
 *
 * The preview marks every block with the source lines it came from
 * (data-line / data-line-end, see lib/markdown/parser.ts); within the block
 * the double-clicked word is looked up in those lines. Rendered text and
 * source differ — markup, link URLs, escapes — so the word's occurrence in
 * the rendered block picks the same occurrence in the source, falling back to
 * the last one found, then to the start of the block.
 */
import type { SourceSpot } from './editorBridge';

/** Positions of every occurrence of `needle` in `text`, without overlaps. */
function occurrences(text: string, needle: string): number[] {
  const found: number[] = [];
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + needle.length)) {
    found.push(at);
  }
  return found;
}

/** How many times `needle` occurs in `text`. */
export function countOccurrences(text: string, needle: string): number {
  return needle ? occurrences(text, needle).length : 0;
}

const clampLine = (line: number, lines: string[]) =>
  Math.min(Math.max(line, 0), Math.max(lines.length - 1, 0));

/** The start of a line's text, past its indentation. */
const lineStart = (lines: string[], line: number): SourceSpot => ({
  line,
  column: (lines[line] ?? '').search(/\S|$/),
  length: 0,
});

/**
 * Locate a word in a block spanning source lines [startLine, endLine).
 * `occurrence` is the 0-based index of the word among its occurrences in the
 * rendered block, up to the one that was clicked.
 */
export function findSourceSpot(
  source: string,
  block: { startLine: number; endLine: number },
  word: string,
  occurrence: number
): SourceSpot {
  const lines = source.split('\n');
  const start = clampLine(block.startLine, lines);
  const end = Math.min(Math.max(block.endLine, start + 1), lines.length);
  const needle = word.trim();
  if (!needle) return lineStart(lines, start);

  const hits: SourceSpot[] = [];
  for (let line = start; line < end; line++) {
    for (const column of occurrences(lines[line], needle)) {
      hits.push({ line, column, length: needle.length });
    }
  }
  if (hits.length === 0) return lineStart(lines, start);
  return hits[Math.min(Math.max(occurrence, 0), hits.length - 1)];
}

/**
 * Locate a word in a fenced code block, whose rendered lines are its source
 * lines: `codeLine` is the 0-based line within the code, and `occurrence` the
 * word's index among its occurrences on that line, up to the one clicked.
 */
export function findCodeSpot(
  source: string,
  fenceLine: number,
  codeLine: number,
  word: string,
  occurrence: number
): SourceSpot {
  const lines = source.split('\n');
  const line = clampLine(fenceLine + 1 + codeLine, lines);
  const needle = word.trim();
  const hits = needle ? occurrences(lines[line], needle) : [];
  if (hits.length === 0) return lineStart(lines, line);
  return {
    line,
    column: hits[Math.min(Math.max(occurrence, 0), hits.length - 1)],
    length: needle.length,
  };
}
