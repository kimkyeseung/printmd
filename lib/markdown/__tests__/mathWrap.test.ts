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

  it('returns anything that is not KaTeX output untouched', () => {
    expect(wrapMathml('<code class="katex-error">x</code>', true)).toBe(
      '<code class="katex-error">x</code>'
    );
  });
});
