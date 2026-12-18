/**
 * Comparing two Markdown documents as they look rather than as they are
 * written. Both sides are rendered the way the preview renders them, and the
 * result is one document: the "after" side, with added text marked <ins> and
 * removed text kept in place as <del>, like tracked changes in a word
 * processor.
 *
 * Blocks are matched first: paragraphs, headings, list items, table rows and
 * cells. A block found on both sides with changes inside is compared word by
 * word (or character by character) with its formatting kept, so bold text,
 * links and inline code stay what they were. A block on one side only is
 * marked whole. Formulas, diagrams, images and checkboxes are compared whole.
 *
 * Works on the DOM: the browser's, or jsdom's in tests.
 */

import type { CompareOptions } from '@/types/history';
import { loadDiff } from './engine';
import { PAIR_SIMILARITY } from './rows';
import { tokenize } from './tokenize';

type DiffModule = Awaited<ReturnType<typeof loadDiff>>;

export interface RenderedDiffLabels {
  /** Read out by screen readers before added text. */
  added: string;
  /** Read out by screen readers before removed text. */
  removed: string;
}

export interface RenderedDiff {
  /** The "after" document with the changes marked. */
  html: string;
  /**
   * How many changes there are. The elements of the change at index i carry
   * data-diff-change="i"; neighbouring changed blocks count as one change.
   */
  changes: number;
}

type DiffOptions = Pick<CompareOptions, 'granularity' | 'ignoreWhitespace'>;

/** Below this share of words in common, two lists or tables are shown as removed and added. */
const CONTAINER_SIMILARITY = 0.2;
/** Above this many removed × added blocks, blocks are paired by position, not by likeness. */
const MAX_PAIRING_CELLS = 250_000;
/** Above this many words in one block, a changed block is shown as removed and added whole. */
const MAX_INLINE_TOKENS = 20_000;
/** Give up on comparing inside one block after this long. */
const INLINE_DIFF_TIMEOUT_MS = 1000;

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

const BLOCK_TAGS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'CAPTION', 'DD', 'DETAILS', 'DIV', 'DL', 'DT',
  'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER',
  'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'SUMMARY', 'TABLE', 'TBODY', 'TD',
  'TFOOT', 'TH', 'THEAD', 'TR', 'UL',
]);

/** Blocks that are compared whole: a changed diagram is shown as the old one and the new one. */
const WHOLE_BLOCK_CLASSES = ['mermaid-diagram', 'math-block', 'page-break'];

/** Inline elements compared whole. (MathML and SVG tag names are lower case: compare upper case.) */
const ATOM_TAGS = new Set(['IMG', 'INPUT', 'BR', 'MATH', 'SVG']);
const ATOM_CLASSES = ['katex', 'math-display'];

/** Blocks with no text of their own: a screen-reader label goes into their first child. */
const LABEL_IN_FIRST_CHILD = new Set(['UL', 'OL', 'DL', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR']);

/** Line numbers differ between the sides without the documents looking any different. */
const LINE_ATTRS_RE = / data-line(?:-end)?="[^"]*"/g;

function isElement(node: Node): node is Element {
  return node.nodeType === ELEMENT_NODE;
}

function hasClass(el: Element, names: string[]): boolean {
  return names.some((name) => el.classList.contains(name));
}

function isBlock(el: Element): boolean {
  return BLOCK_TAGS.has(el.tagName.toUpperCase());
}

function isWholeBlock(el: Element): boolean {
  return el.tagName === 'HR' || hasClass(el, WHOLE_BLOCK_CLASSES);
}

function isAtom(el: Element): boolean {
  return ATOM_TAGS.has(el.tagName.toUpperCase()) || hasClass(el, ATOM_CLASSES) || !el.hasChildNodes();
}

/** A block whose content is all inline: compared word by word. */
function isLeaf(el: Element): boolean {
  if (el.tagName === 'PRE') return true;
  return !Array.from(el.children).some(isBlock);
}

/** A block, or a run of inline content next to blocks (the text of a list item with a sublist). */
type Unit = { block: Element } | { inline: Node[] };

function unitsOf(parent: Node): Unit[] {
  const units: Unit[] = [];
  let run: Node[] = [];
  const flush = () => {
    // Whitespace between blocks is not content.
    if (run.some((node) => isElement(node) || (node.textContent ?? '').trim())) units.push({ inline: run });
    run = [];
  };
  for (const node of Array.from(parent.childNodes)) {
    if (isElement(node) && isBlock(node)) {
      flush();
      units.push({ block: node });
    } else if (isElement(node) || node.nodeType === TEXT_NODE) {
      run.push(node);
    }
  }
  flush();
  return units;
}

function unitNodes(unit: Unit): Node[] {
  return 'block' in unit ? [unit.block] : unit.inline;
}

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function nodeHtml(node: Node): string {
  return isElement(node) ? node.outerHTML : escapeText(node.textContent ?? '');
}

/** What decides whether two units are the same. */
function signature(unit: Unit, ignoreWhitespace: boolean): string {
  const html = unitNodes(unit).map(nodeHtml).join('').replace(LINE_ATTRS_RE, '');
  return ignoreWhitespace ? html.replace(/\s+/g, '') : html;
}

interface Context {
  lib: DiffModule;
  doc: Document;
  options: DiffOptions;
  labels: RenderedDiffLabels;
  /** Token counts of each unit's text, for likeness; computed once per unit. */
  counts: Map<Unit, { counts: Map<string, number>; total: number }>;
}

function tokenCounts(unit: Unit, ctx: Context) {
  let entry = ctx.counts.get(unit);
  if (!entry) {
    const text = unitNodes(unit).map((node) => node.textContent ?? '').join('');
    const tokens = (ctx.options.granularity === 'char' ? Array.from(text) : tokenize(text)).filter((t) => t.trim());
    const counts = new Map<string, number>();
    for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);
    entry = { counts, total: tokens.length };
    ctx.counts.set(unit, entry);
  }
  return entry;
}

/** Share of words two units have in common, 0–1 (see similarity() in rows.ts). */
function likeness(a: Unit, b: Unit, ctx: Context): number {
  const ca = tokenCounts(a, ctx);
  const cb = tokenCounts(b, ctx);
  if (ca.total === 0 && cb.total === 0) return 1;
  if (ca.total === 0 || cb.total === 0) return 0;
  const [small, large] = ca.counts.size <= cb.counts.size ? [ca.counts, cb.counts] : [cb.counts, ca.counts];
  let common = 0;
  for (const [token, n] of small) common += Math.min(n, large.get(token) ?? 0);
  return (2 * common) / (ca.total + cb.total);
}

/** May `a` be shown as changed into `b`? Then how alike they are, else -1. */
function pairScore(a: Unit, b: Unit, ctx: Context, positional: boolean): number {
  if (('inline' in a) !== ('inline' in b)) return -1;
  if ('block' in a && 'block' in b) {
    const x = a.block;
    const y = b.block;
    if (x.tagName !== y.tagName || isWholeBlock(x) || isWholeBlock(y)) return -1;
    // An alert or a diagram is not changed into a different kind of box.
    if (x.tagName === 'DIV' && x.className !== y.className) return -1;
    const score = likeness(a, b, ctx);
    if (positional) return score;
    const needed = isLeaf(x) && isLeaf(y) ? PAIR_SIMILARITY : CONTAINER_SIMILARITY;
    return score >= needed ? score : -1;
  }
  const score = likeness(a, b, ctx);
  return positional || score >= PAIR_SIMILARITY ? score : -1;
}

type Op = { kind: 'pair'; a: Unit; b: Unit } | { kind: 'del'; a: Unit } | { kind: 'add'; b: Unit };

function unitKind(unit: Unit): string {
  return 'block' in unit ? unit.block.tagName : '#inline';
}

/**
 * Between paired units, removed ones come before the added ones. When they
 * match one for one (a formula and an alert replaced by a formula and an
 * alert), each old one goes right before its new one instead.
 */
function interleave(ops: Op[]): Op[] {
  const out: Op[] = [];
  let k = 0;
  while (k < ops.length) {
    if (ops[k].kind === 'pair') {
      out.push(ops[k++]);
      continue;
    }
    const dels: Op[] = [];
    const adds: Op[] = [];
    while (k < ops.length && ops[k].kind === 'del') dels.push(ops[k++]);
    while (k < ops.length && ops[k].kind === 'add') adds.push(ops[k++]);
    const matched =
      dels.length === adds.length &&
      dels.every((op, n) => op.kind === 'del' && adds[n].kind === 'add' && unitKind(op.a) === unitKind(adds[n].b));
    if (matched) dels.forEach((op, n) => out.push(op, adds[n]));
    else out.push(...dels, ...adds);
  }
  return out;
}

/**
 * Which removed units changed into which added ones: the order-keeping
 * pairing with the most likeness in total. Unpaired units are removed before
 * the added ones that took their place.
 *
 * `positional` pairs by position whatever the likeness: table cells, which
 * must stay in their columns.
 */
function pairUnits(removed: Unit[], added: Unit[], ctx: Context, positional: boolean): Op[] {
  const n = removed.length;
  const m = added.length;
  if (positional || n * m > MAX_PAIRING_CELLS) {
    const ops: Op[] = [];
    const dels: Op[] = [];
    const adds: Op[] = [];
    const flush = () => {
      ops.push(...dels, ...adds);
      dels.length = 0;
      adds.length = 0;
    };
    for (let i = 0; i < Math.max(n, m); i++) {
      const a = removed[i];
      const b = added[i];
      if (a && b && pairScore(a, b, ctx, positional) >= 0) {
        flush();
        ops.push({ kind: 'pair', a, b });
      } else {
        if (a) dels.push({ kind: 'del', a });
        if (b) adds.push({ kind: 'add', b });
      }
    }
    flush();
    return ops;
  }

  const width = m + 1;
  const score = new Float64Array((n + 1) * width);
  const pair = new Float64Array(n * m).fill(-1);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const s = pairScore(removed[i - 1], added[j - 1], ctx, false);
      pair[(i - 1) * m + (j - 1)] = s;
      let best = Math.max(score[(i - 1) * width + j], score[i * width + j - 1]);
      if (s >= 0) best = Math.max(best, score[(i - 1) * width + j - 1] + s);
      score[i * width + j] = best;
    }
  }

  // Walking back from the end, added units are taken before removed ones,
  // so that once reversed the removed ones come first.
  const reversed: Op[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const here = score[i * width + j];
    const s = i > 0 && j > 0 ? pair[(i - 1) * m + (j - 1)] : -1;
    if (s >= 0 && here === score[(i - 1) * width + j - 1] + s) {
      reversed.push({ kind: 'pair', a: removed[i - 1], b: added[j - 1] });
      i--;
      j--;
    } else if (j > 0 && here === score[i * width + j - 1]) {
      reversed.push({ kind: 'add', b: added[j - 1] });
      j--;
    } else {
      reversed.push({ kind: 'del', a: removed[i - 1] });
      i--;
    }
  }
  return reversed.reverse();
}

function srLabel(ctx: Context, text: string): Element {
  const span = ctx.doc.createElement('span');
  span.className = 'sr-only';
  span.textContent = text;
  return span;
}

function markElement(ctx: Context, kind: 'add' | 'del'): Element {
  const el = ctx.doc.createElement(kind === 'add' ? 'ins' : 'del');
  el.className = kind === 'add' ? 'diff-ins' : 'diff-del';
  el.appendChild(srLabel(ctx, kind === 'add' ? ctx.labels.added : ctx.labels.removed));
  return el;
}

/** Put a screen-reader label where the block's text begins. */
function labelBlock(el: Element, label: Element): void {
  let target: Element | null = el;
  while (target && LABEL_IN_FIRST_CHILD.has(target.tagName)) target = target.firstElementChild;
  if (!target || target.tagName === 'HR') return;
  target.insertBefore(label, target.firstChild);
}

/** A unit on one side only, marked whole. */
function emitWhole(unit: Unit, kind: 'add' | 'del', out: Node, ctx: Context): void {
  if ('inline' in unit) {
    const mark = markElement(ctx, kind);
    mark.setAttribute('data-diff', kind);
    for (const node of unit.inline) mark.appendChild(node.cloneNode(true));
    out.appendChild(mark);
    return;
  }
  const el = unit.block.cloneNode(true) as Element;
  // Removed headings and footnotes keep no ids: those belong to the "after" side.
  if (kind === 'del') {
    el.removeAttribute('id');
    for (const withId of el.querySelectorAll('[id]')) withId.removeAttribute('id');
  }
  el.setAttribute('data-diff', kind);
  labelBlock(el, srLabel(ctx, kind === 'add' ? ctx.labels.added : ctx.labels.removed));
  out.appendChild(el);
}

interface Token {
  key: string;
  /** A piece of text, or '' for an atom. */
  text: string;
  atom?: Element;
  /** The inline elements the token sits in, outermost first. */
  chain: Element[];
}

/** What tells an inline element's formatting apart: its tag and attributes. */
function elementKey(el: Element): string {
  const attrs = Array.from(el.attributes)
    .filter((attr) => attr.name !== 'id' && !attr.name.startsWith('data-line'))
    .map((attr) => `${attr.name}=${attr.value}`)
    .join(' ');
  return `${el.tagName}[${attrs}]`;
}

function inlineTokens(nodes: Node[], ctx: Context, preformatted: boolean): Token[] {
  const tokens: Token[] = [];
  const unit = ctx.options.granularity;
  const walk = (node: Node, chain: Element[], chainKey: string) => {
    if (node.nodeType === TEXT_NODE) {
      const text = node.textContent ?? '';
      for (const piece of unit === 'char' ? Array.from(text) : tokenize(text)) {
        // Outside code, any run of spaces looks like one space.
        const keyText = !preformatted && !piece.trim() ? ' ' : piece;
        // In code, highlighting follows the text: only the text counts.
        tokens.push({ key: preformatted ? keyText : `${chainKey}\u0001${keyText}`, text: piece, chain });
      }
    } else if (isElement(node)) {
      if (isAtom(node)) {
        const html = node.outerHTML.replace(LINE_ATTRS_RE, '');
        tokens.push({ key: `${preformatted ? '' : chainKey}\u0002${html}`, text: '', atom: node, chain });
      } else {
        const next = [...chain, node];
        const key = preformatted ? '' : `${chainKey}>${elementKey(node)}`;
        for (const child of Array.from(node.childNodes)) walk(child, next, key);
      }
    }
  };
  for (const node of nodes) walk(node, [], '');
  return tokens;
}

type Mark = 'equal' | 'add' | 'del';

/** Rebuild tokens into nodes, reopening their formatting and wrapping changes in <ins>/<del>. */
function buildInline(items: { token: Token; mark: Mark }[], out: Node, ctx: Context): void {
  const stack: { key: Element | Mark; node: Node }[] = [];
  for (const { token, mark } of items) {
    const want: (Element | Mark)[] = mark === 'equal' ? token.chain : [...token.chain, mark];
    let k = 0;
    while (k < stack.length && k < want.length && stack[k].key === want[k]) k++;
    stack.length = k;
    for (; k < want.length; k++) {
      const parent = k === 0 ? out : stack[k - 1].node;
      const w = want[k];
      const node = typeof w === 'string' ? markElement(ctx, w as 'add' | 'del') : w.cloneNode(false);
      parent.appendChild(node);
      stack.push({ key: w, node });
    }
    const parent = stack.length ? stack[stack.length - 1].node : out;
    parent.appendChild(token.atom ? token.atom.cloneNode(true) : ctx.doc.createTextNode(token.text));
  }
}

function isBlank(tokens: Token[]): boolean {
  return tokens.every((t) => !t.atom && !t.text.trim());
}

/**
 * Compare inline content word by word into `out`. Returns whether anything
 * shows as changed, or null when the content is too large to compare.
 */
function diffInline(a: Node[], b: Node[], out: Node, ctx: Context, preformatted: boolean): boolean | null {
  const ta = inlineTokens(a, ctx, preformatted);
  const tb = inlineTokens(b, ctx, preformatted);
  if (ta.length + tb.length > MAX_INLINE_TOKENS) return null;
  const { ignoreWhitespace } = ctx.options;
  const comparator = ignoreWhitespace
    ? (x: string, y: string) => x === y || x.replace(/\s+/g, '') === y.replace(/\s+/g, '')
    : undefined;
  const changes = ctx.lib.diffArrays(
    ta.map((t) => t.key),
    tb.map((t) => t.key),
    { comparator, timeout: INLINE_DIFF_TIMEOUT_MS },
  );
  if (!changes) return null;

  // Runs of tokens: unchanged, or removed and added at one place.
  const runs: { equal: boolean; removed: Token[]; added: Token[] }[] = [];
  let i = 0;
  let j = 0;
  for (const change of changes) {
    const count = change.count ?? change.value.length;
    let last = runs[runs.length - 1];
    if (change.removed || change.added) {
      if (!last || last.equal) runs.push((last = { equal: false, removed: [], added: [] }));
      if (change.removed) {
        last.removed.push(...ta.slice(i, i + count));
        i += count;
      } else {
        last.added.push(...tb.slice(j, j + count));
        j += count;
      }
    } else {
      // Unchanged tokens are taken from the "after" side.
      runs.push({ equal: true, removed: ta.slice(i, i + count), added: tb.slice(j, j + count) });
      i += count;
      j += count;
    }
  }

  // A space between two changes joins them: "~~Thursday 2pm~~ Friday 10am"
  // reads better than each word struck out and replaced in turn.
  for (let k = runs.length - 2; k >= 1; k--) {
    const [before, space, after] = [runs[k - 1], runs[k], runs[k + 1]];
    if (!after || !space.equal || before.equal || after.equal || !isBlank(space.added)) continue;
    before.removed.push(...space.removed, ...after.removed);
    before.added.push(...space.added, ...after.added);
    runs.splice(k, 2);
  }

  const items: { token: Token; mark: Mark }[] = [];
  let changed = false;
  for (const run of runs) {
    if (run.equal) {
      for (const token of run.added) items.push({ token, mark: 'equal' });
      continue;
    }
    // With whitespace ignored, a change made only of spaces is not shown.
    const quiet = ignoreWhitespace && isBlank(run.removed) && isBlank(run.added);
    if (!quiet) {
      changed = true;
      for (const token of run.removed) items.push({ token, mark: 'del' });
    }
    for (const token of run.added) items.push({ token, mark: quiet ? 'equal' : 'add' });
  }
  buildInline(items, out, ctx);
  return changed;
}

function emitPair(a: Unit, b: Unit, out: Node, ctx: Context): void {
  if ('inline' in a && 'inline' in b) {
    const wrap = ctx.doc.createElement('span');
    const changed = diffInline(a.inline, b.inline, wrap, ctx, false);
    if (changed === null) {
      emitWhole(a, 'del', out, ctx);
      emitWhole(b, 'add', out, ctx);
    } else if (changed) {
      wrap.setAttribute('data-diff', 'mod');
      out.appendChild(wrap);
    } else {
      while (wrap.firstChild) out.appendChild(wrap.firstChild);
    }
    return;
  }
  if (!('block' in a && 'block' in b)) return;

  const el = b.block.cloneNode(false) as Element;
  if (isLeaf(a.block) && isLeaf(b.block)) {
    const preformatted = b.block.tagName === 'PRE';
    const changed = diffInline(Array.from(a.block.childNodes), Array.from(b.block.childNodes), el, ctx, preformatted);
    if (changed === null) {
      emitWhole(a, 'del', out, ctx);
      emitWhole(b, 'add', out, ctx);
      return;
    }
    if (changed) el.setAttribute('data-diff', 'mod');
  } else {
    diffUnits(unitsOf(a.block), unitsOf(b.block), el, ctx, b.block.tagName === 'TR');
  }
  out.appendChild(el);
}

function diffUnits(a: Unit[], b: Unit[], out: Node, ctx: Context, positional = false): void {
  const { ignoreWhitespace } = ctx.options;
  const changes = ctx.lib.diffArrays(
    a.map((unit) => signature(unit, ignoreWhitespace)),
    b.map((unit) => signature(unit, ignoreWhitespace)),
  );
  let removed: Unit[] = [];
  let added: Unit[] = [];
  const flush = () => {
    for (const op of interleave(pairUnits(removed, added, ctx, positional))) {
      if (op.kind === 'pair') emitPair(op.a, op.b, out, ctx);
      else if (op.kind === 'del') emitWhole(op.a, 'del', out, ctx);
      else emitWhole(op.b, 'add', out, ctx);
    }
    removed = [];
    added = [];
  };

  let i = 0;
  let j = 0;
  for (const change of changes) {
    const count = change.count ?? change.value.length;
    if (change.removed) {
      removed.push(...a.slice(i, i + count));
      i += count;
    } else if (change.added) {
      added.push(...b.slice(j, j + count));
      j += count;
    } else {
      flush();
      for (let k = 0; k < count; k++) {
        for (const node of unitNodes(b[j + k])) out.appendChild(node.cloneNode(true));
      }
      i += count;
      j += count;
    }
  }
  flush();
}

/**
 * Number the changes for "next change": each outermost marked element, with
 * neighbouring ones (a removed paragraph and the one that replaced it) as
 * one change.
 */
function numberChanges(root: Element): number {
  const marked = Array.from(root.querySelectorAll('[data-diff]')).filter(
    (el) => !el.parentElement?.closest('[data-diff]'),
  );
  let index = -1;
  let previous: Element | null = null;
  for (const el of marked) {
    if (!previous || el.previousElementSibling !== previous) index++;
    el.setAttribute('data-diff-change', String(index));
    previous = el;
  }
  return index + 1;
}

/**
 * Compare two rendered (and sanitized) documents. The result is built from
 * their own elements plus <ins>, <del> and <span> marks, so it is as safe as
 * they are.
 */
export async function diffRenderedHtml(
  beforeHtml: string,
  afterHtml: string,
  options: DiffOptions,
  labels: RenderedDiffLabels,
): Promise<RenderedDiff> {
  const lib = await loadDiff();
  // Template content is inert: nothing in it loads or runs while it's compared.
  const parse = (html: string) => {
    const template = document.createElement('template');
    template.innerHTML = html;
    return template.content;
  };
  const before = parse(beforeHtml);
  const after = parse(afterHtml);
  const doc = after.ownerDocument;
  const root = doc.createElement('div');
  const ctx: Context = { lib, doc, options, labels, counts: new Map() };
  diffUnits(unitsOf(before), unitsOf(after), root, ctx);
  const changes = numberChanges(root);
  return { html: root.innerHTML, changes };
}
