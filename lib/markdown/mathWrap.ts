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
 * Subexpressions — fractions, roots, \left…\right groups, matrices — are
 * never split, so a single term wider than the line still overflows.
 */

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

const MATH_RE = /^<span class="katex"><math([^>]*)><mrow>([\s\S]*)<\/mrow><\/math><\/span>$/;

/** Zero-width space: a line-break opportunity that takes no room. */
const BREAK = '\u200B';

/**
 * Split KaTeX's MathML output (annotation already removed) so it can wrap.
 * Returns the input unchanged when there's nowhere to break.
 */
export function wrapMathml(html: string, displayMode: boolean): string {
  const match = html.match(MATH_RE);
  if (!match) return html;

  const [, mathAttrs, inner] = match;
  const elements = topLevelElements(inner);
  if (!elements || elements.length < 2) return html;

  const children: Child[] = elements.map((el) => ({ html: el, kind: classify(el) }));

  const breaks = new Set<number>();
  const infix = new Set<number>();
  for (let i = 1; i < children.length; i++) {
    const operator = breakBefore(children, i, displayMode);
    if (operator === -1) continue;
    breaks.add(i);
    infix.add(operator);
  }
  if (breaks.size === 0) return html;

  // An operator at a piece's edge loses its infix spacing (first in a row, it
  // reads as a prefix sign), so it gets that spacing spelled out.
  const pieces: string[][] = [[]];
  children.forEach((child, i) => {
    if (breaks.has(i)) pieces.push([]);
    pieces[pieces.length - 1].push(infix.has(i) ? withInfixSpacing(child) : child.html);
  });

  // Display formulas become inline pieces, kept in display style; the block
  // around them centres the lines.
  const attrs = displayMode
    ? `${mathAttrs.replace(/\s*display="block"/, '')} displaystyle="true"`
    : mathAttrs;

  const rendered = pieces.map((piece) => `<math${attrs}><mrow>${piece.join('')}</mrow></math>`);

  return `<span class="katex katex-wrap">${rendered.join(BREAK)}</span>`;
}
