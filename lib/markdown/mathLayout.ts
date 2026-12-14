/**
 * Fill in MathML layout that Chromium leaves out.
 *
 * Formulas are KaTeX's MathML output, laid out by the browser. Chromium
 * implements MathML Core, which drops a few things KaTeX relies on:
 *
 * - Table columns. KaTeX gives each table (aligned, cases, matrices, arrays)
 *   its columns' alignment and the gaps between them, as columnalign and
 *   columnspacing on <mtable>. MathML Core has neither, so every cell is
 *   centred and padded alike: the second line of an aligned formula drifts
 *   to the middle instead of lining up at its "=".
 * - Delimiter bars. \lvert, \rVert, \left| and \big\| come out as an <mo>
 *   holding ∣ or ∥, which the operator dictionary spaces like the relation
 *   \mid: "∣ x ∣" instead of "|x|".
 */

const TABLE_TAG_RE = /<(\/?)(mtable|mtr|mtd)\b([^>]*)>/g;

/** MathML's default gap between columns, used when a table gives none. */
const DEFAULT_COLUMN_SPACING = '0.8em';

interface Table {
  aligns: string[];
  spacings: string[];
  column: number;
}

export const attribute = (attrs: string, name: string) =>
  attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

export const words = (value: string | undefined) => (value ?? '').trim().split(/\s+/).filter(Boolean);

/** A list attribute's value for column i: the last value repeats. */
export const valueAt = (list: string[], i: number) => list[Math.min(i, list.length - 1)];

/**
 * Copy each table column's alignment onto its cells (content styles turn it
 * into text-align), and spell the gap before each column out as an <mspace>
 * at the start of its cells, the cells' own padding being removed in content
 * styles. Nested tables keep their own columns.
 */
export function layoutMathTables(mathml: string): string {
  if (!mathml.includes('<mtable')) return mathml;

  const tables: Table[] = [];
  return mathml.replace(TABLE_TAG_RE, (tag, closing: string, name: string, attrs: string) => {
    if (name === 'mtable') {
      if (closing) {
        tables.pop();
      } else {
        const spacings = words(attribute(attrs, 'columnspacing'));
        tables.push({
          aligns: words(attribute(attrs, 'columnalign')),
          spacings: spacings.length > 0 ? spacings : [DEFAULT_COLUMN_SPACING],
          column: 0,
        });
      }
      return tag;
    }

    const table = tables[tables.length - 1];
    if (!table || closing) return tag;
    if (name === 'mtr') {
      table.column = 0;
      return tag;
    }

    const column = table.column++;
    const align = table.aligns.length > 0 ? valueAt(table.aligns, column) : undefined;
    let cell = align && !/\bcolumnalign=/.test(attrs) ? `<mtd${attrs} columnalign="${align}">` : tag;
    const gap = column > 0 ? valueAt(table.spacings, column - 1) : undefined;
    if (gap && parseFloat(gap) > 0) cell += `<mspace width="${gap}"></mspace>`;
    return cell;
  });
}

/**
 * Delimiter bars: an <mo> holding ∣ or ∥ marked as a fence or with its
 * stretchiness set (\lvert, \left|, \big\|…), and no spacing of its own. The
 * relations \mid and \parallel come out as a bare <mo> and keep theirs.
 */
const BAR_RE = /<mo\b([^>]*\b(?:fence|stretchy)="[^"]*"[^>]*)>([∣∥])<\/mo>/g;

/** Set delimiter bars tight against what they enclose, as TeX does. */
export function tightenBars(mathml: string): string {
  return mathml.replace(BAR_RE, (tag, attrs: string, bar: string) =>
    /\b[lr]space=/.test(attrs) ? tag : `<mo${attrs} lspace="0em" rspace="0em">${bar}</mo>`
  );
}
