import { describe, it, expect } from 'vitest';
import {
  buildPrintDocument,
  fitWideCode,
  fitWideTables,
  getPrintGeometry,
  resolvePrintColors,
  toMonochrome,
  HEADER_FOOTER_HEIGHT_MM,
  PRINT_ROOT_CLASS,
} from '../printDocument';
import type { CustomFont, GlobalStyles, ElementStyles } from '@/types/style';
import type { PrintSettings } from '@/types/print';

const customFonts: CustomFont[] = [
  { name: 'MyBrand', url: 'data:font/woff2;base64,d09GMgABAAAAAA==' },
];

const globalStyles: GlobalStyles = {
  fontSize: 16,
  fontFamily: 'Georgia, serif',
  textColor: '#222222',
  backgroundColor: '#fffdf5',
  lineHeight: 1.6,
  linkColor: '#0070f3',
  codeBackground: '#eeeeee',
  maxWidth: 800,
  padding: { top: 40, right: 40, bottom: 40, left: 40 },
};

const settings: PrintSettings = {
  paperSize: 'A4',
  orientation: 'portrait',
  margins: { top: 20, right: 20, bottom: 20, left: 20 },
  includeBackground: true,
  header: { enabled: true, left: '{title}', center: '', right: '{date}' },
  footer: { enabled: true, left: '', center: '{page} / {pages}', right: '' },
};

const elementStyles: ElementStyles = {
  h1: {
    color: '#111111',
    fontSize: 32,
    marginTop: 48,
    borderBottomStyle: 'solid',
    borderBottomWidth: 2,
    borderBottomColor: '#0070f3',
  },
  h2: { borderBottomStyle: 'none' },
  blockquote: { backgroundColor: '#f0f0f0', paddingLeft: 24 },
  paragraph: { color: '#333333' },
};

function build(overrides: Partial<PrintSettings> = {}, fonts: CustomFont[] = []) {
  const merged = { ...settings, ...overrides };
  return buildPrintDocument({
    html: '<h1>Title</h1>',
    title: 'My Doc',
    geometry: getPrintGeometry(merged),
    colors: resolvePrintColors(globalStyles, merged.includeBackground),
    styles: globalStyles,
    elementStyles,
    customFonts: fonts,
    includeBackground: merged.includeBackground,
  });
}

describe('getPrintGeometry', () => {
  it('derives the content box from paper size and margins', () => {
    const geometry = getPrintGeometry(settings);
    expect(geometry.paperWidthMm).toBe(210);
    expect(geometry.paperHeightMm).toBe(297);
    expect(geometry.contentWidthMm).toBe(170);
  });

  it('reserves space for an enabled header and footer', () => {
    const geometry = getPrintGeometry(settings);
    // 297 - 20 - 20 - 8 - 8
    expect(geometry.pageContentHeightMm).toBe(241);
    expect(geometry.contentTopMm).toBe(20 + HEADER_FOOTER_HEIGHT_MM);
  });

  it('reclaims that space when header and footer are disabled', () => {
    const geometry = getPrintGeometry({
      ...settings,
      header: { ...settings.header, enabled: false },
      footer: { ...settings.footer, enabled: false },
    });
    expect(geometry.pageContentHeightMm).toBe(257);
    expect(geometry.contentTopMm).toBe(20);
  });

  it('swaps dimensions for landscape', () => {
    const geometry = getPrintGeometry({ ...settings, orientation: 'landscape' });
    expect(geometry.paperWidthMm).toBe(297);
    expect(geometry.paperHeightMm).toBe(210);
  });
});

describe('resolvePrintColors', () => {
  it('uses the theme palette when the background is included', () => {
    const colors = resolvePrintColors(globalStyles, true);
    expect(colors.background).toBe('#fffdf5');
    expect(colors.text).toBe('#222222');
    expect(colors.headerFooter).toBe('#222222');
  });

  it('falls back to black on white otherwise', () => {
    const colors = resolvePrintColors(globalStyles, false);
    expect(colors.background).toBe('#ffffff');
    expect(colors.text).toBe('#1a1a1a');
  });
});

describe('toMonochrome', () => {
  it('drops colour properties', () => {
    const result = toMonochrome(elementStyles);
    expect(result.h1?.color).toBeUndefined();
    expect(result.h1?.borderBottomColor).toBeUndefined();
    expect(result.blockquote?.backgroundColor).toBeUndefined();
  });

  it('keeps layout properties', () => {
    const result = toMonochrome(elementStyles);
    expect(result.h1?.fontSize).toBe(32);
    expect(result.h1?.marginTop).toBe(48);
    expect(result.h1?.borderBottomWidth).toBe(2);
    expect(result.h1?.borderBottomStyle).toBe('solid');
    expect(result.blockquote?.paddingLeft).toBe(24);
  });

  it('keeps a fill that was turned off, so base stripes stay off', () => {
    const result = toMonochrome({ tableEvenRow: { backgroundColor: 'transparent' } });
    expect(result.tableEvenRow?.backgroundColor).toBe('transparent');
  });

  it('does not mutate the input', () => {
    toMonochrome(elementStyles);
    expect(elementStyles.h1?.color).toBe('#111111');
  });
});

/** Build a document with the given title and read back what landed in <title>. */
function titleOf(title: string): string {
  const doc = buildPrintDocument({
    html: '',
    title,
    geometry: getPrintGeometry(settings),
    colors: resolvePrintColors(globalStyles, true),
    styles: globalStyles,
    elementStyles: {},
    customFonts: [],
    includeBackground: true,
  });
  return /<title>([^<]*)<\/title>/.exec(doc)?.[1] ?? '';
}

describe('buildPrintDocument', () => {
  it('wraps the content in a single measurable root', () => {
    const doc = build();
    expect(doc).toContain(`<div class="${PRINT_ROOT_CLASS}">`);
    expect(doc).toContain('<div class="preview-content"><h1>Title</h1></div>');
  });

  it('applies the theme palette and typography to the root', () => {
    const doc = build();
    expect(doc).toContain('background-color: #fffdf5;');
    expect(doc).toContain('font-family: Georgia, serif;');
    expect(doc).toContain('font-size: 16px;');
  });

  it('keeps element layout when printing without the background', () => {
    const doc = build({ includeBackground: false });
    // Layout survives, so pagination matches the colour version.
    expect(doc).toContain('font-size: 32px');
    expect(doc).toContain('margin-top: 48px');
    expect(doc).toContain('padding-left: 24px');
  });

  it('drops element colours when printing without the background', () => {
    const doc = build({ includeBackground: false });
    expect(doc).not.toContain('#111111');
    expect(doc).not.toContain('#f0f0f0');
    expect(doc).not.toContain('#333333');
  });

  it('still honours a preset that turns a base border off', () => {
    const doc = build({ includeBackground: false });
    expect(doc).toContain('.preview-content h2 { border-bottom: none }');
  });

  it('falls back to currentColor for borders left without a colour', () => {
    const doc = build({ includeBackground: false });
    expect(doc).toContain('border-bottom: 2px solid currentColor');
  });

  it('appends extra CSS after the shared rules', () => {
    const doc = buildPrintDocument({
      html: '',
      title: 'Extra',
      geometry: getPrintGeometry(settings),
      colors: resolvePrintColors(globalStyles, true),
      styles: globalStyles,
      elementStyles: {},
      customFonts: [],
      includeBackground: true,
      extraCss: '.print-page { color: red; }',
    });
    expect(doc.indexOf('.print-page { color: red; }')).toBeGreaterThan(
      doc.indexOf('.preview-content')
    );
  });

  it('embeds uploaded fonts, which the iframe cannot inherit', () => {
    const doc = build({}, customFonts);
    expect(doc).toContain("font-family: 'MyBrand'");
    expect(doc).toContain('data:font/woff2;base64,d09GMgABAAAAAA==');
  });

  it('declares @font-face before the rules that use it', () => {
    const doc = build({}, customFonts);
    expect(doc.indexOf('@font-face')).toBeLessThan(doc.indexOf(`.${PRINT_ROOT_CLASS} {`));
  });

  it('emits no @font-face when nothing was uploaded', () => {
    expect(build()).not.toContain('@font-face');
  });

  it('sets a document title, which names the saved PDF', () => {
    expect(build()).toContain('<title>My Doc</title>');
  });

  it('cleans markup out of the title', () => {
    // cleanTitle strips angle brackets as filesystem-forbidden, so they never
    // reach the markup in the first place.
    expect(titleOf('**Report** <script>/2026')).toBe('Report script2026');
  });

  it('escapes what cleanTitle leaves behind', () => {
    expect(titleOf('Q1 & Q2')).toBe('Q1 &amp; Q2');
  });
});

describe('fitWideTables', () => {
  /**
   * jsdom does no layout: the root is 600px wide, and each table is as wide
   * as its columns need (`natural`) times its zoom, starting `left` px in.
   */
  function setup(tables: { natural: number; left?: number }[]) {
    const root = document.createElement('div');
    root.innerHTML = tables.map(() => '<table><tr><td>x</td></tr></table>').join('');
    Object.defineProperty(root, 'clientWidth', { value: 600 });
    root.getBoundingClientRect = () => ({ left: 0, right: 600, width: 600, top: 0, bottom: 0, height: 0 }) as DOMRect;
    root.querySelectorAll('table').forEach((table, i) => {
      const { natural, left = 0 } = tables[i];
      table.getBoundingClientRect = () => {
        const width = natural * (parseFloat(table.style.zoom) || 1);
        return { left, right: left + width, width, top: 0, bottom: 0, height: 0 } as DOMRect;
      };
    });
    document.body.appendChild(root);
    return root;
  }

  it('zooms a table wider than the page down to the page width', () => {
    const root = setup([{ natural: 800 }]);
    fitWideTables(root);
    const table = root.querySelector('table')!;
    expect(parseFloat(table.style.zoom)).toBeCloseTo(0.75);
    expect(table.getBoundingClientRect().width).toBeCloseTo(600);
    root.remove();
  });

  it('fits an indented table into the room left of the margin', () => {
    const root = setup([{ natural: 600, left: 40 }]);
    fitWideTables(root);
    expect(root.querySelector('table')!.getBoundingClientRect().right).toBeCloseTo(600);
    root.remove();
  });

  it('leaves tables that already fit alone', () => {
    const root = setup([{ natural: 600 }, { natural: 300 }]);
    fitWideTables(root);
    root.querySelectorAll('table').forEach((table) => expect(table.style.zoom).toBe(''));
    root.remove();
  });
});

describe('fitWideCode', () => {
  /**
   * jsdom does no layout: each code block is 600px wide, and its longest line
   * (padding included) is `natural` px at 16px, scaling with the font size.
   */
  function setup(blocks: { natural: number }[]) {
    const root = document.createElement('div');
    root.innerHTML = blocks.map(() => '<pre style="font-size: 16px"><code>x</code></pre>').join('');
    root.querySelectorAll('pre').forEach((pre, i) => {
      Object.defineProperty(pre, 'clientWidth', { value: 600 });
      Object.defineProperty(pre, 'scrollWidth', {
        get: () => {
          if (pre.style.whiteSpace === 'pre-wrap') return 600;
          return Math.max(600, (blocks[i].natural * parseFloat(pre.style.fontSize)) / 16);
        },
      });
    });
    document.body.appendChild(root);
    return root;
  }

  it('shrinks a block whose longest line is wider than the page until it fits', () => {
    const root = setup([{ natural: 800 }]);
    fitWideCode(root);
    const pre = root.querySelector('pre')!;
    expect(parseFloat(pre.style.fontSize)).toBeCloseTo(12);
    expect(pre.scrollWidth).toBeLessThanOrEqual(601);
    expect(pre.style.whiteSpace).toBe('');
    root.remove();
  });

  it('leaves blocks that already fit alone', () => {
    const root = setup([{ natural: 600 }, { natural: 200 }]);
    fitWideCode(root);
    root.querySelectorAll('pre').forEach((pre) => expect(pre.style.fontSize).toBe('16px'));
    root.remove();
  });

  it('wraps at half size rather than shrinking a very long line further', () => {
    const root = setup([{ natural: 2000 }]);
    fitWideCode(root);
    const pre = root.querySelector('pre')!;
    expect(pre.style.fontSize).toBe('8px');
    expect(pre.style.whiteSpace).toBe('pre-wrap');
    expect(pre.style.overflowWrap).toBe('anywhere');
    root.remove();
  });
});

describe('fitWideCode, run again', () => {
  /** A 600px block whose longest line is `natural()` px at 16px; see the setup above. */
  function block(natural: () => number) {
    const root = document.createElement('div');
    root.innerHTML = '<pre style="font-size: 16px"><code>x</code></pre>';
    const pre = root.querySelector('pre')!;
    Object.defineProperty(pre, 'clientWidth', { value: 600 });
    Object.defineProperty(pre, 'scrollWidth', {
      get: () =>
        pre.style.whiteSpace === 'pre-wrap' ? 600 : Math.max(600, (natural() * parseFloat(pre.style.fontSize)) / 16),
    });
    document.body.appendChild(root);
    return { root, pre };
  }

  it('starts from the block as written, not from its last fit', () => {
    let natural = 800;
    const { root, pre } = block(() => natural);
    fitWideCode(root);
    expect(parseFloat(pre.style.fontSize)).toBeCloseTo(12);
    fitWideCode(root);
    expect(parseFloat(pre.style.fontSize)).toBeCloseTo(12);
    natural = 1000;
    fitWideCode(root);
    expect(parseFloat(pre.style.fontSize)).toBeCloseTo(9.6);
    root.remove();
  });

  it('gives a block back its own size once it fits again, and unwraps it', () => {
    let natural = 4000;
    const { root, pre } = block(() => natural);
    fitWideCode(root);
    expect(pre.style.whiteSpace).toBe('pre-wrap');
    natural = 500;
    fitWideCode(root);
    expect(pre.style.fontSize).toBe('16px');
    expect(pre.style.whiteSpace).toBe('');
    expect(pre.style.overflowWrap).toBe('');
    root.remove();
  });
});
