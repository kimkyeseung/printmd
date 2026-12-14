/**
 * Let long formulas wrap.
 *
 * Formulas are KaTeX's MathML output, which browsers lay out natively — and
 * never break across lines, so a long formula scrolled sideways on screen and
 * was cut off on paper. TeX breaks a formula at the top level of its row, next
 * to a relation (=, ≤, →…) or binary operator (+, −, ×…), and so does KaTeX's
 * HTML renderer.
 *
 * This splits the top-level row of KaTeX's output at those points into
 * several <math> elements side by side, with a break opportunity between
 * them. On one line they read exactly as before; when the line is too narrow
 * they wrap. Display formulas break before the operator, so it starts the
 * continuation line, but never before the first relation, which keeps the
 * left-hand side with it; inline formulas break after it, as TeX does. Commas
 * break after, in both.
 *
 * A long \left…\right group is opened up so the row can break inside it too.
 * Each of its delimiters sits beside an invisible, zero-width copy of the
 * whole group, as TeX authors do with \vphantom, so it keeps the group's full
 * height in whichever piece it lands. Short groups stay whole, as in TeX.
 *
 * A long aligned formula (aligned, align, split, gathered…) is laid out as an
 * HTML table with a formula in each cell, rather than as one MathML table, so
 * a cell too long for the line wraps inside its column. A continuation line
 * to the right of the "=" starts a little after it, like TeX's \quad.
 *
 * Fractions, roots and matrices are never split, so a single term wider than
 * the line still overflows: it scrolls on screen and is shrunk to fit on
 * paper (lib/print/printDocument.ts).
 */

import { attribute, valueAt, words } from './mathLayout';

const RELATIONS = new Set([
  '=', ':', '≠', '<', '>', '≤', '≥', '≦', '≧', '≪', '≫', '≈', '≃', '≅', '≡', '≢', '∼', '≍', '∝',
  '≐', '≔', '≜', '≝', '≺', '≻', '⪯', '⪰', '≲', '≳', '⊂', '⊃', '⊆', '⊇', '⊊', '⊋', '∈', '∉',
  '∋', '⊢', '⊨', '→', '←', '↔', '⇒', '⇐', '⇔', '⟶', '⟵', '⟷', '⟹', '⟸', '⟺', '↦', '⟼', '↪',
]);

const BINARY = new Set([
  '+', '−', '-', '±', '∓', '×', '÷', '⋅', '·', '∗', '∘', '∙', '∪', '∩', '∧', '∨', '⊕', '⊖',
  '⊗', '⊘', '⊙', '∖', '⋆', '⊎', '⊓', '⊔',
]);

/**
 * <mo> contents that end an operand, so an operator may follow them as infix:
 * closing brackets, factorial, primes, ellipses.
 */
const OPERAND_ENDS = new Set([
  ')', ']', '}', '⟩', '⌋', '⌉', '|', '‖', '!', '′', '″', '‴', '…', '⋯', '⋮', '⋱',
]);

/** Infix spacing from the MathML operator dictionary, as [lspace, rspace]. */
const SPACING: Record<'relation' | 'binary' | 'comma', [string, string]> = {
  relation: ['0.2778em', '0.2778em'],
  binary: ['0.2222em', '0.2222em'],
  comma: ['0em', '0.1667em'],
};

type Kind = 'relation' | 'binary' | 'comma' | 'operandEnd' | 'otherOperator' | 'operand';

interface Child {
  html: string;
  kind: Kind;
}

const MO_RE = /^<mo\b[^>]*>([\s\S]*)<\/mo>$/;

const decode = (text: string) =>
  text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

function classify(html: string): Kind {
  const mo = html.match(MO_RE);
  if (!mo) return 'operand';
  // KaTeX wraps some symbols once more: <mo><mi>≔</mi></mo>.
  const text = decode(mo[1].replace(/<[^>]+>/g, ''));
  if (RELATIONS.has(text)) return 'relation';
  if (BINARY.has(text)) return 'binary';
  if (text === ',') return 'comma';
  if (OPERAND_ENDS.has(text)) return 'operandEnd';
  return 'otherOperator';
}

/** Whether a child ends an operand, so an operator after it is infix. */
const endsOperand = (child: Child | undefined) =>
  child !== undefined && (child.kind === 'operand' || child.kind === 'operandEnd');

/**
 * Split an element list into its top-level elements, or null if it isn't a
 * well-formed sequence of elements.
 */
function topLevelElements(inner: string): string[] | null {
  const tag = /<(\/?)([a-zA-Z][\w-]*)\b[^>]*?(\/?)>/g;
  const elements: string[] = [];
  let depth = 0;
  let start = 0;
  let end = 0;

  for (let m = tag.exec(inner); m; m = tag.exec(inner)) {
    const [whole, closing, , selfClosing] = m;
    if (depth === 0 && m.index !== end) return null; // stray text between elements
    if (closing) {
      depth--;
      if (depth < 0) return null;
      if (depth === 0) {
        end = tag.lastIndex;
        elements.push(inner.slice(start, end));
      }
    } else if (selfClosing) {
      if (depth === 0) {
        end = tag.lastIndex;
        elements.push(whole);
      }
    } else {
      if (depth === 0) start = m.index;
      depth++;
    }
  }

  return depth === 0 && end === inner.length ? elements : null;
}

/** Give an operator explicit infix spacing, which it would lose at a piece's edge. */
function withInfixSpacing(child: Child): string {
  if (child.kind !== 'relation' && child.kind !== 'binary' && child.kind !== 'comma') {
    return child.html;
  }
  const [lspace, rspace] = SPACING[child.kind];
  return child.html.replace(/^<mo\b([^>]*)>/, (_, attrs: string) => {
    let next = attrs;
    if (!/\blspace=/.test(next)) next += ` lspace="${lspace}"`;
    if (!/\brspace=/.test(next)) next += ` rspace="${rspace}"`;
    return `<mo${next}>`;
  });
}

/**
 * Whether a break may go between children[i - 1] and children[i]. Returns the
 * index of the infix operator the break sits next to, or -1 for no break.
 */
function breakBefore(children: Child[], i: number, displayMode: boolean): number {
  const prev = children[i - 1];
  const current = children[i];

  // After a comma that follows an operand: "a," / "b".
  if (prev.kind === 'comma' && endsOperand(children[i - 2])) {
    const ok = current.kind !== 'relation' && current.kind !== 'comma' && current.kind !== 'operandEnd';
    return ok ? i - 1 : -1;
  }

  if (displayMode) {
    // Before an infix operator: "a" / "+ b". Not before the first relation:
    // that would leave a short left-hand side ("A") alone above the rest.
    const firstRelation =
      current.kind === 'relation' && !children.slice(0, i).some((child) => child.kind === 'relation');
    const ok =
      (current.kind === 'relation' || current.kind === 'binary') && endsOperand(prev) && !firstRelation;
    return ok ? i : -1;
  }

  // After an infix operator: "a +" / "b", or after a compound relation:
  // "a :=" / "b". Not inside the compound, or before a closing bracket.
  const beforePrev = children[i - 2];
  const ok =
    (prev.kind === 'relation' || prev.kind === 'binary') &&
    (endsOperand(beforePrev) || (prev.kind === 'relation' && beforePrev?.kind === 'relation')) &&
    current.kind !== 'relation' &&
    current.kind !== 'operandEnd' &&
    current.kind !== 'comma';
  return ok ? i - 1 : -1;
}

/**
 * A long \left…\right group gets opened up only from this many characters
 * of visible text inside it: shorter ones fit on any line.
 */
const FENCE_MIN_TEXT = 20;

/** Likewise an aligned formula, from this many characters in its longest row. */
const TABLE_MIN_TEXT = 24;

/** How many characters a piece of MathML shows. */
const textLength = (html: string) => decode(html.replace(/<[^>]+>/g, '')).replace(/\s/g, '').length;

/** A delimiter that \left, \middle or \right made: a fence that stretches. */
const isStretchyFence = (html: string) =>
  /^<mo\b[^>]*\bfence="true"/.test(html) && !/^<mo\b[^>]*\bstretchy="false"/.test(html);

const MROW_RE = /^<mrow>([\s\S]*)<\/mrow>$/;
const SCRIPT_RE = /^<(msup|msub|msubsup)([^>]*)>([\s\S]*)<\/\1>$/;

/** A \left…\right group: its delimiters (\left. and \right. make none) and contents. */
interface FencedRow {
  open: string | null;
  inner: string[];
  close: string | null;
}

/** A \left…\right group, with the script on its whole, as \right)^2 makes. */
interface FencedGroup extends FencedRow {
  script: { tag: string; attrs: string; rest: string } | null;
}

function fencedRow(html: string): FencedRow | null {
  const row = html.match(MROW_RE);
  const children = row && topLevelElements(row[1]);
  if (!children || children.length < 2) return null;
  const first = children[0];
  const last = children[children.length - 1];
  const open = isStretchyFence(first) ? first : null;
  const close = isStretchyFence(last) ? last : null;
  if (!open && !close) return null;
  return { open, close, inner: children.slice(open ? 1 : 0, close ? -1 : undefined) };
}

function fencedGroup(html: string): FencedGroup | null {
  const direct = fencedRow(html);
  if (direct) return { ...direct, script: null };

  const scripted = html.match(SCRIPT_RE);
  const parts = scripted && topLevelElements(scripted[3]);
  const base = parts && parts.length > 1 ? fencedRow(parts[0]) : null;
  if (!scripted || !parts || !base) return null;
  return { ...base, script: { tag: scripted[1], attrs: scripted[2], rest: parts.slice(1).join('') } };
}

/**
 * A row's children, with each long \left…\right group opened up into its
 * delimiters and contents so the row can break inside it too.
 */
function rowChildren(elements: string[]): Child[] {
  return elements.flatMap((html): Child[] => {
    const group = fencedGroup(html);
    if (!group || textLength(group.inner.join('')) < FENCE_MIN_TEXT) {
      return [{ html, kind: classify(html) }];
    }

    // Each delimiter sits beside an invisible, zero-width copy of the group,
    // so it stretches to the group's full height in whichever piece it lands.
    // Its class clips the copy (content styles): drawn past its zero width it
    // would still widen the scrolling area.
    const strut = `<mpadded width="0" class="katex-strut"><mphantom><mrow>${group.inner.join('')}</mrow></mphantom></mpadded>`;
    const children: Child[] = [];
    if (group.open) children.push({ html: `<mrow>${group.open}${strut}</mrow>`, kind: 'otherOperator' });
    for (const child of rowChildren(group.inner)) {
      // \middle| and the like
      children.push(isStretchyFence(child.html) ? { ...child, html: `<mrow>${strut}${child.html}</mrow>` } : child);
    }
    if (group.close || group.script) {
      let close = `<mrow>${strut}${group.close ?? ''}</mrow>`;
      if (group.script) {
        const { tag, attrs, rest } = group.script;
        close = `<${tag}${attrs}>${close}${rest}</${tag}>`;
      }
      children.push({ html: close, kind: 'operandEnd' });
    }
    return children;
  });
}

/**
 * Split a row at its break points, as the rows of the <math> pieces; null
 * when there's nowhere to break.
 */
function splitRow(elements: string[], displayMode: boolean): string[] | null {
  const children = rowChildren(elements);
  if (children.length < 2) return null;

  const breaks = new Set<number>();
  const infix = new Set<number>();
  for (let i = 1; i < children.length; i++) {
    const operator = breakBefore(children, i, displayMode);
    if (operator === -1) continue;
    breaks.add(i);
    infix.add(operator);
  }
  if (breaks.size === 0) return null;

  // An operator at a piece's edge loses its infix spacing (first in a row, it
  // reads as a prefix sign), so it gets that spacing spelled out.
  const pieces: string[][] = [[]];
  children.forEach((child, i) => {
    if (breaks.has(i)) pieces.push([]);
    pieces[pieces.length - 1].push(infix.has(i) ? withInfixSpacing(child) : child.html);
  });
  return pieces.map((piece) => piece.join(''));
}

const TABLE_RE = /^<mtable([^>]*)>([\s\S]*)<\/mtable>$/;
const TABLE_ROW_RE = /^<mtr\b[^>]*>([\s\S]*)<\/mtr>$/;
const TABLE_CELL_RE = /^<mtd\b([^>]*)>([\s\S]*)<\/mtd>$/;
/** What KaTeX puts around each cell of an aligned formula. */
const CELL_STYLE_RE = /^<mstyle scriptlevel="0" displaystyle="true">([\s\S]*)<\/mstyle>$/;
/** The gap layoutMathTables (mathLayout.ts) puts at the start of a cell. */
const CELL_GAP_RE = /^<mspace\b[^>]*><\/mspace>/;
/** The cells KaTeX adds around the columns of a numbered environment. */
const FILLER_CELL_RE = /\bclass\s*=\s*"[^"]*\b(?:mtr-glue|mml-eqn-num)\b/;

/** A cell's content as a row's children. */
function cellElements(content: string): string[] | null {
  const inside = content.match(CELL_STYLE_RE)?.[1] ?? content;
  const row = inside.match(MROW_RE);
  return row && !fencedRow(inside) ? topLevelElements(row[1]) : topLevelElements(inside);
}

/**
 * Lay a long aligned formula out as rows and columns of formulas, each cell
 * split so it can wrap. Null for anything else: short formulas, matrices,
 * tables with rules or equation numbers stay one MathML table.
 */
function alignedTable(body: string, math: (row: string) => string): string | null {
  const table = body.match(TABLE_RE);
  if (!table || topLevelElements(body)?.length !== 1) return null;
  const [, attrs, inner] = table;
  if (/\b(?:columnlines|rowlines|frame)="/.test(attrs)) return null;

  const rowElements = topLevelElements(inner);
  if (!rowElements) return null;
  const rows: string[][] = [];
  for (const rowHtml of rowElements) {
    const row = rowHtml.match(TABLE_ROW_RE);
    const cells = row && topLevelElements(row[1]);
    if (!cells) return null;
    const contents: string[] = [];
    for (const cellHtml of cells) {
      const cell = cellHtml.match(TABLE_CELL_RE);
      if (!cell) return null;
      if (FILLER_CELL_RE.test(cell[1])) {
        if (cell[2] !== '') return null; // an equation number
        continue;
      }
      contents.push(cell[2].replace(CELL_GAP_RE, ''));
    }
    rows.push(contents);
  }

  // Pairs of right- and left-aligned columns (aligned, align, split, alignat)
  // or a single centred one (gathered, gather, equation).
  const aligns = words(attribute(attrs, 'columnalign'));
  const columns = Math.max(0, ...rows.map((cells) => cells.length));
  const pairs = aligns[0] === 'right' && aligns[1] === 'left';
  const centred = columns === 1 && aligns.every((align) => align === 'center');
  if (!pairs && !centred) return null;
  if (Math.max(0, ...rows.map((cells) => textLength(cells.join('')))) < TABLE_MIN_TEXT) return null;

  const spacings = words(attribute(attrs, 'columnspacing'));
  const rendered: string[] = [];
  for (const cells of rows) {
    let row = '';
    for (const [column, content] of cells.entries()) {
      const elements = cellElements(content);
      if (!elements) return null;
      const pieces = splitRow(elements, true) ?? [elements.join('')];
      const gap = column > 0 && spacings.length > 0 ? valueAt(spacings, column - 1) : undefined;
      if (gap && parseFloat(gap) > 0) pieces[0] = `<mspace width="${gap}"></mspace>${pieces[0]}`;
      const align = centred ? 'center' : column % 2 === 0 ? 'right' : 'left';
      row += `<span class="katex-cell katex-cell-${align}">${pieces.map(math).join(BREAK)}</span>`;
    }
    rendered.push(`<span class="katex-row">${row}</span>`);
  }
  return `<span class="katex katex-table">${rendered.join('')}</span>`;
}

const MATH_RE = /^<span class="katex"><math([^>]*)>([\s\S]*)<\/math><\/span>$/;

/** Zero-width space: a line-break opportunity that takes no room. */
const BREAK = '\u200B';

/**
 * Split KaTeX's MathML output (annotation already removed) so it can wrap.
 * Returns the input unchanged when there's nowhere to break.
 */
export function wrapMathml(html: string, displayMode: boolean): string {
  const match = html.match(MATH_RE);
  if (!match) return html;
  const [, mathAttrs, body] = match;

  // Display formulas become inline pieces, kept in display style; the block
  // around them centres the lines.
  const attrs = displayMode
    ? `${mathAttrs.replace(/\s*display="block"/, '')} displaystyle="true"`
    : mathAttrs;
  const math = (row: string) => `<math${attrs}><mrow>${row}</mrow></math>`;

  if (body.startsWith('<mtable')) {
    return (displayMode && alignedTable(body, math)) || html;
  }

  const row = body.match(MROW_RE);
  if (!row) return html;
  // A formula that is one \left…\right group comes as that group's own row.
  const elements = fencedRow(body) ? [body] : topLevelElements(row[1]);
  const pieces = elements && splitRow(elements, displayMode);
  if (!pieces) return html;

  return `<span class="katex katex-wrap">${pieces.map(math).join(BREAK)}</span>`;
}
