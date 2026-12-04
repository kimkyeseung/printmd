/**
 * Comparing two Markdown texts line by line, with changed lines paired up
 * and the changed words (or characters) inside them highlighted.
 *
 * The `diff` library is loaded on first use, so it stays out of the bundle
 * until something is actually compared.
 */

import type { CompareOptions, DiffStats } from '@/types/history';
import { tokenize } from './tokenize';
import { changeStarts, mergeParts, pairChangeBlock, type Line, type Part, type Row } from './rows';

type DiffModule = typeof import('diff');

let diffModule: Promise<DiffModule> | null = null;

export function loadDiff(): Promise<DiffModule> {
  diffModule ??= import('diff').catch((error) => {
    diffModule = null;
    throw error;
  });
  return diffModule;
}

/** Give up on the line comparison after this long and show everything as changed. */
const LINE_DIFF_TIMEOUT_MS = 3000;
/** Above this many lines in total, skip highlighting inside lines. */
const MAX_LINES_FOR_HIGHLIGHT = 20_000;
/** Lines longer than this (tables, embedded data) are highlighted as a whole. */
const MAX_LINE_LENGTH_FOR_HIGHLIGHT = 10_000;

export interface DiffResult {
  rows: Row[];
  stats: DiffStats;
  /** Row indexes where each run of changes begins. */
  changeStarts: number[];
  /** True when the texts were too large to highlight inside lines, or to compare at all. */
  degraded: boolean;
}

function splitLines(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, '\n');
  if (normalized === '') return [];
  const lines = normalized.split('\n');
  // A final newline ends the last line rather than starting an empty one.
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** "Ignore whitespace" ignores all of it, so fixing spacing between words doesn't count as a change. */
function withoutWhitespace(line: string): string {
  return line.replace(/\s+/g, '');
}

/** Compare line arrays; whole lines are the tokens. */
function diffLineArrays(lib: DiffModule, a: string[], b: string[], ignoreWhitespace: boolean, timeout?: number) {
  const comparator = ignoreWhitespace
    ? (x: string, y: string) => x === y || withoutWhitespace(x) === withoutWhitespace(y)
    : undefined;
  return timeout === undefined
    ? lib.diffArrays(a, b, { comparator })
    : lib.diffArrays(a, b, { comparator, timeout });
}

function highlighter(lib: DiffModule, options: CompareOptions) {
  return (left: Line, right: Line): [Part[] | undefined, Part[] | undefined] => {
    if (left.text.length > MAX_LINE_LENGTH_FOR_HIGHLIGHT || right.text.length > MAX_LINE_LENGTH_FOR_HIGHLIGHT) {
      return [undefined, undefined];
    }
    const changes =
      options.granularity === 'char'
        ? lib.diffChars(left.text, right.text).map((c) => ({ ...c, text: c.value }))
        : lib.diffArrays(tokenize(left.text), tokenize(right.text)).map((c) => ({ ...c, text: c.value.join('') }));

    const leftParts: Part[] = [];
    const rightParts: Part[] = [];
    for (const change of changes) {
      // With whitespace ignored, a change made only of spaces is not highlighted.
      const quiet = options.ignoreWhitespace && !change.text.trim();
      if (change.removed) leftParts.push({ text: change.text, kind: quiet ? 'equal' : 'del' });
      else if (change.added) rightParts.push({ text: change.text, kind: quiet ? 'equal' : 'add' });
      else {
        leftParts.push({ text: change.text, kind: 'equal' });
        rightParts.push({ text: change.text, kind: 'equal' });
      }
    }
    return [mergeParts(leftParts), mergeParts(rightParts)];
  };
}

function countStats(rows: Row[]): DiffStats {
  let added = 0;
  let removed = 0;
  for (const row of rows) {
    if (row.kind === 'add' || row.kind === 'mod') added++;
    if (row.kind === 'del' || row.kind === 'mod') removed++;
  }
  return { added, removed };
}

export async function diffDocuments(before: string, after: string, options: CompareOptions): Promise<DiffResult> {
  const lib = await loadDiff();
  const a = splitLines(before);
  const b = splitLines(after);
  const changes = diffLineArrays(lib, a, b, options.ignoreWhitespace, LINE_DIFF_TIMEOUT_MS);

  const line = (lines: string[], index: number): Line => ({ no: index + 1, text: lines[index] });

  if (!changes) {
    // Too big to compare in time: show the whole of each side as changed.
    const rows: Row[] = [
      ...a.map((_, i): Row => ({ kind: 'del', left: line(a, i) })),
      ...b.map((_, i): Row => ({ kind: 'add', right: line(b, i) })),
    ];
    return { rows, stats: countStats(rows), changeStarts: changeStarts(rows), degraded: true };
  }

  const highlight = a.length + b.length <= MAX_LINES_FOR_HIGHLIGHT ? highlighter(lib, options) : undefined;
  const rows: Row[] = [];
  let i = 0; // next line of `before`
  let j = 0; // next line of `after`
  let removed: Line[] = [];
  let added: Line[] = [];
  const flush = () => {
    if (removed.length || added.length) rows.push(...pairChangeBlock(removed, added, highlight, options.granularity));
    removed = [];
    added = [];
  };

  // Lines are taken from each side by position rather than from the change's
  // value: with whitespace ignored, "unchanged" lines can still differ, and
  // each side must show its own.
  for (const change of changes) {
    const count = change.count ?? change.value.length;
    if (change.removed) {
      for (let k = 0; k < count; k++) removed.push(line(a, i++));
    } else if (change.added) {
      for (let k = 0; k < count; k++) added.push(line(b, j++));
    } else {
      flush();
      for (let k = 0; k < count; k++) rows.push({ kind: 'equal', left: line(a, i++), right: line(b, j++) });
    }
  }
  flush();

  return { rows, stats: countStats(rows), changeStarts: changeStarts(rows), degraded: !highlight };
}

/** Lines added and removed between two texts — the +/− shown for a version. */
export async function countLineChanges(before: string, after: string): Promise<DiffStats> {
  const lib = await loadDiff();
  // No timeout, so there's always an answer; `?? []` is for the type only.
  const changes = diffLineArrays(lib, splitLines(before), splitLines(after), false) ?? [];
  let added = 0;
  let removed = 0;
  for (const change of changes) {
    if (change.added) added += change.value.length;
    else if (change.removed) removed += change.value.length;
  }
  return { added, removed };
}
