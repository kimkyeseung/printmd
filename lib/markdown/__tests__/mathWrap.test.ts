import { describe, it, expect } from 'vitest';
import { renderTex } from '../extensions';
import { wrapMathml } from '../mathWrap';

/** The <math> pieces of a rendered formula, as their inner rows. */
const pieces = (html: string) =>
  [...html.matchAll(/<math[^>]*><mrow>([\s\S]*?)<\/mrow><\/math>/g)].map((m) => m[1]);

/** The text content of each piece, e.g. "a+b". */
const texts = (html: string) => pieces(html).map((p) => p.replace(/<[^>]+>/g, ''));

describe('wrapMathml', () => {
  it('breaks a display formula before its operators', () => {
    expect(texts(renderTex('a+b=c=d', true))).toEqual(['a', '+b=c', '=d']);
  });

  it('keeps the left-hand side with the first relation in a display formula', () => {
    expect(texts(renderTex('y = a + b', true))).toEqual(['y=a', '+b']);
    const matrix = renderTex('A = \\begin{pmatrix} a & b \\end{pmatrix}', true);
    expect(matrix).not.toContain('katex-wrap');
  });

  it('breaks an inline formula after its operators', () => {
    expect(texts(renderTex('a+b=c', false))).toEqual(['a+', 'b=', 'c']);
  });

  it('keeps display pieces inline, in display style, with a break opportunity between them', () => {
    const html = renderTex('a+b', true);
    expect(html).toContain('class="katex katex-wrap"');
    expect(html).not.toContain('display="block"');
    expect(html).toContain('displaystyle="true"');
    expect(html).toContain('</math>​<math');
  });

  it('spells out infix spacing for the operator at a break', () => {
    const [, second, third] = pieces(renderTex('a=b+c=d', true));
    expect(second).toMatch(/^<mo lspace="0.2222em" rspace="0.2222em">\+<\/mo>/);
    expect(third).toMatch(/^<mo lspace="0.2778em" rspace="0.2778em">=<\/mo>/);
  });

  it('leaves a leading sign alone', () => {
    const html = renderTex('-x + y', true);
    expect(texts(html)).toEqual(['−x', '+y']);
    expect(pieces(html)[0]).toMatch(/^<mo>−<\/mo>/);
  });

  it('does not split a unary sign from its operand', () => {
    expect(texts(renderTex('a = b = -c', true))).toEqual(['a=b', '=−c']);
    expect(texts(renderTex('a = -b', false))).toEqual(['a=', '−b']);
  });

  it('breaks after a closing bracket but never inside a group', () => {
    expect(texts(renderTex('y = f(x) = x^2 + 1', true))).toEqual(['y=f(x)', '=x2', '+1']);
    expect(texts(renderTex('\\left( a+b \\right) + 1', true))).toEqual(['(a+b)', '+1']);
    expect(texts(renderTex('\\frac{a+b}{c} + 1', true))).toEqual(['a+bc', '+1']);
  });

  it('keeps compound relations together', () => {
    expect(texts(renderTex('x = a := b', true))).toEqual(['x=a', ':=b']);
    expect(texts(renderTex('a := b', false))).toEqual(['a:=', 'b']);
  });

  it('recognises operators KaTeX wraps in another element', () => {
    expect(texts(renderTex('x = a \\coloneqq b', true))).toEqual(['x=a', '≔b']);
  });

  it('breaks after an ellipsis or factorial', () => {
    expect(texts(renderTex('a + \\cdots + z', true))).toEqual(['a', '+⋯', '+z']);
    expect(texts(renderTex('n! + 1', true))).toEqual(['n!', '+1']);
  });

  it('breaks after commas', () => {
    expect(texts(renderTex('a, b, c', false))).toEqual(['a,', 'b,', 'c']);
    expect(texts(renderTex('a, b, c', true))).toEqual(['a,', 'b,', 'c']);
  });

  it('leaves formulas with nowhere to break unchanged', () => {
    for (const tex of ['x', '\\frac{a}{b}', '\\begin{aligned}a&=b\\\\c&=d\\end{aligned}']) {
      const html = renderTex(tex, true);
      expect(html).not.toContain('katex-wrap');
      expect(html).toContain('display="block"');
    }
  });

  it('keeps a formula that is one short \\left…\\right group whole', () => {
    // Split, the closing bracket would only reach the height of the "+c" piece.
    const html = renderTex('\\left( \\frac{a}{b} + c \\right)', true);
    expect(html).not.toContain('katex-wrap');
    expect(html).toContain('display="block"');
  });

  it('returns anything that is not KaTeX output untouched', () => {
    expect(wrapMathml('<code class="katex-error">x</code>', true)).toBe(
      '<code class="katex-error">x</code>'
    );
  });
});

/** What each piece shows: its text without the invisible copies that size its brackets. */
const shown = (html: string) =>
  pieces(html).map((p) => p.replace(/<mphantom>[\s\S]*?<\/mphantom>/g, '').replace(/<[^>]+>/g, ''));

const longSum = Array.from({ length: 12 }, (_, i) => `a_{${i + 1}}`).join(' + ');

describe('wrapMathml: long \\left…\\right groups', () => {
  it('opens a long group up so it breaks inside, keeping its script on the closing bracket', () => {
    const html = renderTex(`\\left( ${longSum} \\right)^2`, true);
    expect(html).toContain('katex-wrap');
    const texts = shown(html);
    expect(texts[0]).toBe('(a1');
    expect(texts[texts.length - 1]).toBe('+a12)2');
    expect(texts.join('')).toBe(`(${Array.from({ length: 12 }, (_, i) => `a${i + 1}`).join('+')})2`);
  });

  it('gives each bracket an invisible, zero-width copy of the group to stretch against', () => {
    const html = renderTex(`\\left( \\frac{1}{2} + ${longSum} \\right)^2`, true);
    const all = pieces(html);
    expect(all[0]).toMatch(/^<mrow><mo fence="true">\(<\/mo><mpadded width="0" class="katex-strut"><mphantom><mrow><mfrac>/);
    expect(all[all.length - 1]).toMatch(
      /<msup><mrow><mpadded width="0" class="katex-strut"><mphantom><mrow><mfrac>[\s\S]*<\/mphantom><\/mpadded><mo fence="true">\)<\/mo><\/mrow><mn>2<\/mn><\/msup>$/
    );
  });

  it('opens a long group inside a formula, in inline formulas too', () => {
    expect(shown(renderTex(`x = \\left[ ${longSum} \\right] + c`, true))[0]).toBe('x=[a1');
    const inline = shown(renderTex(`x = \\left[ ${longSum} \\right] + c`, false));
    expect(inline[0]).toBe('x=');
    expect(inline[1]).toBe('[a1+');
    expect(inline[inline.length - 1]).toBe('c');
  });

  it('never ends a line on an opening bracket', () => {
    const texts = shown(renderTex(`\\left( -a + ${longSum} \\right)`, true));
    expect(texts[0]).toBe('(−a');
  });

  it('sizes a \\middle bar like the brackets', () => {
    const html = renderTex(`\\left\\{ x \\middle| ${longSum} \\right\\}`, true);
    expect(html).toMatch(/<mrow><mpadded width="0" class="katex-strut"><mphantom>[\s\S]*?<\/mphantom><\/mpadded><mo fence="true"[^>]*>\|<\/mo><\/mrow>/);
  });
});

describe('wrapMathml: long aligned formulas', () => {
  const cells = (html: string) =>
    [...html.matchAll(/<span class="katex-cell katex-cell-(\w+)">([\s\S]*?)<\/span>/g)].map((m) => ({
      align: m[1],
      texts: shown(m[2]),
    }));
  const rows = (html: string) => (html.match(/<span class="katex-row">/g) ?? []).length;

  it('lays a long aligned formula out as rows of right- and left-aligned cells that wrap', () => {
    const html = renderTex(`\\begin{aligned} f(x) &= ${longSum} \\\\ g(x) &= b \\end{aligned}`, true);
    expect(html).toMatch(/^<span class="katex katex-table">/);
    expect(rows(html)).toBe(2);
    const [lhs, rhs, lhs2, rhs2] = cells(html);
    expect(lhs).toEqual({ align: 'right', texts: ['f(x)'] });
    expect(rhs.align).toBe('left');
    expect(rhs.texts[0]).toBe('=a1');
    expect(rhs.texts.length).toBe(12);
    expect(lhs2).toEqual({ align: 'right', texts: ['g(x)'] });
    expect(rhs2).toEqual({ align: 'left', texts: ['=b'] });
    expect(html).toContain('displaystyle="true"');
    expect(html).not.toContain('<mtable');
  });

  it('drops the filler cells of numbered environments and keeps the gap between pairs', () => {
    const align = renderTex(`\\begin{align} a &= ${longSum} \\\\ c &= d \\end{align}`, true);
    expect(cells(align).map((c) => c.align)).toEqual(['right', 'left', 'right', 'left']);
    const pairs = renderTex(`\\begin{aligned} a &= ${longSum} & c &= d \\end{aligned}`, true);
    expect(cells(pairs).map((c) => c.align)).toEqual(['right', 'left', 'right', 'left']);
    expect(pairs).toContain('<span class="katex-cell katex-cell-right"><math xmlns="http://www.w3.org/1998/Math/MathML" displaystyle="true"><mrow><mspace width="1em"></mspace><mi>c</mi>');
  });

  it('centres the lines of a long gathered formula', () => {
    const html = renderTex(`\\begin{gathered} y = ${longSum} \\\\ z = 1 \\end{gathered}`, true);
    expect(cells(html).map((c) => c.align)).toEqual(['center', 'center']);
  });

  it('leaves short aligned formulas, matrices and inline ones as MathML tables', () => {
    for (const [tex, display] of [
      ['\\begin{aligned} a &= b \\\\ c &= d \\end{aligned}', true],
      [`\\begin{matrix} ${longSum} & b \\\\ c & d \\end{matrix}`, true],
      [`\\begin{array}{r|l} ${longSum} & b \\end{array}`, true],
      [`\\begin{aligned} a &= ${longSum} \\end{aligned}`, false],
    ] as const) {
      const html = renderTex(tex, display);
      expect(html).toContain('<mtable');
      expect(html).not.toContain('katex-table');
    }
  });
});
