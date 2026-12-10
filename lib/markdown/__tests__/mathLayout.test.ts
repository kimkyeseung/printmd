import { describe, it, expect } from 'vitest';
import { renderTex } from '../extensions';
import { layoutMathTables, tightenBars } from '../mathLayout';

/** Each cell's opening: its alignment and the gap before it, e.g. "right" or "left+1em". */
const cells = (html: string) =>
  [...html.matchAll(/<mtd( columnalign="(\w+)")?>(<mspace width="([^"]+)"><\/mspace>)?/g)].map(
    ([, , align, , gap]) => `${align ?? 'center'}${gap ? `+${gap}` : ''}`
  );

describe('layoutMathTables', () => {
  it('aligns the columns of an aligned formula at their relation', () => {
    const html = renderTex('\\begin{aligned} a &= b + c \\\\ &= d \\end{aligned}', true);
    expect(cells(html)).toEqual(['right', 'left', 'right', 'left']);
  });

  it('spells out the gaps between column pairs, repeating the last value', () => {
    const html = renderTex('\\begin{aligned} a &= b & c &= d \\end{aligned}', true);
    // columnspacing="0em 1em 0em": no gap inside a pair, 1em between pairs.
    expect(cells(html)).toEqual(['right', 'left', 'right+1em', 'left']);
  });

  it('left-aligns the cases of a cases block with a gap between columns', () => {
    const html = renderTex('f(x) = \\begin{cases} 1 & x > 0 \\\\ 0 & \\text{otherwise} \\end{cases}', true);
    expect(cells(html)).toEqual(['left', 'left+1em', 'left', 'left+1em']);
  });

  it('keeps matrix columns centred, with their gap', () => {
    const html = renderTex('\\begin{pmatrix} a & b \\end{pmatrix}', true);
    expect(cells(html)).toEqual(['center', 'center+1em']);
  });

  it('gives a nested table its own columns', () => {
    const html = layoutMathTables(
      '<mtable columnalign="right left" columnspacing="0em">' +
        '<mtr><mtd><mi>A</mi></mtd><mtd>' +
        '<mtable columnalign="center center" columnspacing="1em"><mtr><mtd><mn>1</mn></mtd><mtd><mn>2</mn></mtd></mtr></mtable>' +
        '</mtd></mtr>' +
        '<mtr><mtd><mi>B</mi></mtd><mtd><mi>c</mi></mtd></mtr>' +
        '</mtable>'
    );
    expect(cells(html)).toEqual(['right', 'left', 'center', 'center+1em', 'right', 'left']);
  });

  it('uses the default gap when a table gives none, and leaves formulas without tables alone', () => {
    expect(cells(layoutMathTables('<mtable><mtr><mtd></mtd><mtd></mtd></mtr></mtable>'))).toEqual([
      'center',
      'center+0.8em',
    ]);
    expect(layoutMathTables('<mi>x</mi>')).toBe('<mi>x</mi>');
  });
});

describe('tightenBars', () => {
  it('sets delimiter bars tight against their contents', () => {
    for (const tex of ['\\lvert x \\rvert', '\\left| x \\right|', '\\lVert x \\rVert', '\\big\\| x \\big\\|']) {
      const bars = renderTex(tex, true).match(/<mo\b[^>]*>[∣∥]<\/mo>/g);
      expect(bars, tex).toHaveLength(2);
      for (const bar of bars!) expect(bar, tex).toContain('lspace="0em" rspace="0em"');
    }
  });

  it('keeps the spacing of the relations \\mid and \\parallel', () => {
    expect(renderTex('a \\mid b', true)).toContain('<mo>∣</mo>');
    expect(renderTex('a \\parallel b', true)).toContain('<mo>∥</mo>');
  });

  it('keeps spacing a bar already has', () => {
    const html = '<mo fence="true" lspace="0.05em" rspace="0.05em">∣</mo>';
    expect(tightenBars(html)).toBe(html);
  });
});
