/**
 * The rows a comparison is drawn from, and the pure steps that build them:
 * pairing changed lines across the two sides, and folding unchanged runs.
 *
 * A row is one line on each side, so side-by-side and unified views both
 * render straight from it, and wrapped long lines stay aligned.
 */

import { tokenize } from './tokenize';

export type PartKind = 'equal' | 'add' | 'del';

/** A stretch of a changed line, highlighted when it is not `equal`. */
export interface Part {
  text: string;
  kind: PartKind;
}

export interface Line {
  /** 1-based line number on its side. */
  no: number;
  text: string;
  /** Highlights inside the line; absent when the whole line counts as changed. */
  parts?: Part[];
}

export type Row =
  | { kind: 'equal'; left: Line; right: Line }
  /** A line changed in place: the same line on both sides, with highlights. */
  | { kind: 'mod'; left: Line; right: Line }
  | { kind: 'del'; left: Line }
  | { kind: 'add'; right: Line };

/** Unchanged rows hidden behind a "n unchanged lines" button. */
export interface Fold {
  kind: 'fold';
  /** Index of the first hidden row. */
  start: number;
  count: number;
}

export type DisplayRow = Row | Fold;

/** Below this share of words in common, two lines are shown as removed and added, not changed. */
export const PAIR_SIMILARITY = 0.4;

/**
 * Share of non-space tokens two lines have in common, 0–1. Tokens are words,
 * or characters when changes are highlighted by character — "colour" and
 * "color" share no word but most of their letters.
 */
export function similarity(a: string, b: string, unit: 'word' | 'char' = 'word'): number {
  const split = (s: string) => (unit === 'char' ? [...s] : tokenize(s));
  const ta = split(a).filter((t) => t.trim());
  const tb = split(b).filter((t) => t.trim());
  if (ta.length === 0 && tb.length === 0) return 1;
  if (ta.length === 0 || tb.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const t of ta) counts.set(t, (counts.get(t) ?? 0) + 1);
  let common = 0;
  for (const t of tb) {
    const n = counts.get(t);
    if (n) {
      common++;
      counts.set(t, n - 1);
    }
  }
  return (2 * common) / (ta.length + tb.length);
}

/**
 * Rows for a block of removed lines followed by added lines. Lines at the
 * same position are paired as one changed line when they are alike enough;
 * the rest are shown as removed, then added.
 *
 * `highlight` fills in the parts of a paired line; `unit` is what likeness
 * is measured in (see similarity()).
 */
export function pairChangeBlock(
  removed: Line[],
  added: Line[],
  highlight: (left: Line, right: Line) => [Part[] | undefined, Part[] | undefined] = () => [undefined, undefined],
  unit: 'word' | 'char' = 'word',
): Row[] {
  const rows: Row[] = [];
  let dels: Line[] = [];
  let adds: Line[] = [];
  const flush = () => {
    for (const left of dels) rows.push({ kind: 'del', left });
    for (const right of adds) rows.push({ kind: 'add', right });
    dels = [];
    adds = [];
  };
  const n = Math.max(removed.length, added.length);
  for (let i = 0; i < n; i++) {
    const left = removed[i];
    const right = added[i];
    if (left && right && similarity(left.text, right.text, unit) >= PAIR_SIMILARITY) {
      flush();
      const [leftParts, rightParts] = highlight(left, right);
      rows.push({
        kind: 'mod',
        left: leftParts ? { ...left, parts: leftParts } : left,
        right: rightParts ? { ...right, parts: rightParts } : right,
      });
    } else {
      if (left) dels.push(left);
      if (right) adds.push(right);
    }
  }
  flush();
  return rows;
}

/** Indexes of the rows where each run of changes begins, for "next change" navigation. */
export function changeStarts(rows: Row[]): number[] {
  const starts: number[] = [];
  rows.forEach((row, i) => {
    if (row.kind !== 'equal' && (i === 0 || rows[i - 1].kind === 'equal')) starts.push(i);
  });
  return starts;
}

/**
 * Hide runs of unchanged rows, keeping `context` rows next to each change.
 * Runs that would hide fewer than `minFold` rows stay visible: a button
 * saying "2 unchanged lines" saves nothing.
 */
export function foldRows(rows: Row[], context = 3, minFold = 4): DisplayRow[] {
  const out: DisplayRow[] = [];
  let i = 0;
  while (i < rows.length) {
    if (rows[i].kind !== 'equal') {
      out.push(rows[i]);
      i++;
      continue;
    }
    let end = i;
    while (end < rows.length && rows[end].kind === 'equal') end++;
    // [i, end) is a run of unchanged rows.
    const keepBefore = i === 0 ? 0 : context;
    const keepAfter = end === rows.length ? 0 : context;
    const hidden = end - i - keepBefore - keepAfter;
    if (hidden >= minFold) {
      for (let k = i; k < i + keepBefore; k++) out.push(rows[k]);
      out.push({ kind: 'fold', start: i + keepBefore, count: hidden });
      for (let k = end - keepAfter; k < end; k++) out.push(rows[k]);
    } else {
      for (let k = i; k < end; k++) out.push(rows[k]);
    }
    i = end;
  }
  return out;
}

/** Join neighbouring parts of the same kind. */
export function mergeParts(parts: Part[]): Part[] {
  const out: Part[] = [];
  for (const part of parts) {
    if (!part.text) continue;
    const last = out[out.length - 1];
    if (last && last.kind === part.kind) last.text += part.text;
    else out.push({ ...part });
  }
  return out;
}
