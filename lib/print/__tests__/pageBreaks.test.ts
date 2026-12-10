import { describe, it, expect } from 'vitest';
import {
  closingBorderAt,
  computePageBreaks,
  findForcedBreaks,
  findRowEdges,
  headerForPage,
  ZONE_PRIORITY,
  type KeepTogetherZone,
  type RepeatableHeader,
} from '../pageBreaks';

describe('computePageBreaks', () => {
  it('returns [0] when content fits in one page', () => {
    expect(computePageBreaks(500, 1000, [])).toEqual([0]);
  });

  it('returns [0] when content equals page height', () => {
    expect(computePageBreaks(1000, 1000, [])).toEqual([0]);
  });

  it('splits evenly when there are no keep-together zones', () => {
    const breaks = computePageBreaks(2500, 1000, []);
    expect(breaks).toEqual([0, 1000, 2000]);
  });

  it('adjusts break to avoid splitting a keep-together zone', () => {
    // Zone from 950 to 1050 — the default break at 1000 falls inside it
    const zones: KeepTogetherZone[] = [{ top: 950, bottom: 1050 }];
    const breaks = computePageBreaks(2500, 1000, zones);

    // First break should be moved to the zone's top edge
    expect(breaks[0]).toBe(0);
    expect(breaks[1]).toBe(950);
  });

  it('does not shift break beyond 25% of page height', () => {
    // Zone starts very early — shifting would exceed 25% limit
    const zones: KeepTogetherZone[] = [{ top: 600, bottom: 1100 }];
    const breaks = computePageBreaks(2500, 1000, zones);

    // Should not shift to 599 (that's 401px shift = 40% > 25%)
    // Break stays at 1000
    expect(breaks[1]).toBe(1000);
  });

  it('handles zone at the very start of a page (no conflict)', () => {
    // Zone from 1000 to 1100 — break at 1000 is at zone.top, not inside
    const zones: KeepTogetherZone[] = [{ top: 1000, bottom: 1100 }];
    const breaks = computePageBreaks(2500, 1000, zones);
    expect(breaks[1]).toBe(1000); // No adjustment needed
  });

  it('handles multiple zones across pages', () => {
    const zones: KeepTogetherZone[] = [
      { top: 950, bottom: 1050 },  // near first break
      { top: 1900, bottom: 2000 }, // near second break
    ];
    const breaks = computePageBreaks(3000, 1000, zones);

    expect(breaks[0]).toBe(0);
    // First break adjusted to zone 1's top edge
    expect(breaks[1]).toBe(950);
    // Second break depends on first, so we just verify it exists
    expect(breaks.length).toBeGreaterThanOrEqual(3);
  });

  it('does not create duplicate or regressive breaks', () => {
    const zones: KeepTogetherZone[] = [{ top: 980, bottom: 1020 }];
    const breaks = computePageBreaks(3000, 1000, zones);

    for (let i = 1; i < breaks.length; i++) {
      expect(breaks[i]).toBeGreaterThan(breaks[i - 1]);
    }
  });

  it('handles empty zones array', () => {
    const breaks = computePageBreaks(3000, 1000, []);
    expect(breaks).toEqual([0, 1000, 2000]);
  });

  it('breaks between adjacent rows instead of cascading up the table', () => {
    // Rows touch: each one's bottom is the next one's top.
    const rows: KeepTogetherZone[] = [900, 940, 980, 1020].map((top) => ({
      top,
      bottom: top + 40,
      priority: ZONE_PRIORITY.row,
    }));
    expect(computePageBreaks(2500, 1000, rows)[1]).toBe(980);
  });

  it('moves out of nested zones: a line inside a row', () => {
    const zones: KeepTogetherZone[] = [
      { top: 960, bottom: 1040, priority: ZONE_PRIORITY.row },
      { top: 990, bottom: 1010, priority: ZONE_PRIORITY.atomic },
    ];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(960);
  });

  it('gives up a keep-with-next zone before a line of text', () => {
    // Keeping the heading with its paragraph would cost too much; the line
    // the ideal break falls in still moves whole to the next page.
    const zones: KeepTogetherZone[] = [
      { top: 600, bottom: 1100, priority: ZONE_PRIORITY.keepWithNext },
      { top: 990, bottom: 1015, priority: ZONE_PRIORITY.atomic },
    ];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(990);
  });

  it('splits a row too tall to move, but between its lines', () => {
    const zones: KeepTogetherZone[] = [
      { top: 500, bottom: 1500, priority: ZONE_PRIORITY.row },
      { top: 970, bottom: 995, priority: ZONE_PRIORITY.atomic },
      { top: 995, bottom: 1020, priority: ZONE_PRIORITY.atomic },
    ];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(995);
  });

  it('cuts at the ideal point when nothing can move far enough', () => {
    const zones: KeepTogetherZone[] = [{ top: 100, bottom: 1900, priority: ZONE_PRIORITY.atomic }];
    expect(computePageBreaks(2500, 1000, zones)).toEqual([0, 1000, 2000]);
  });

  it('moves a picture that fits on a page to the next one, however far', () => {
    const zones: KeepTogetherZone[] = [{ top: 600, bottom: 1300, priority: ZONE_PRIORITY.atomic }];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(600);
  });

  it('takes the heading above a picture along with it', () => {
    const zones: KeepTogetherZone[] = [
      { top: 500, bottom: 1300, priority: ZONE_PRIORITY.heading },
      { top: 500, bottom: 540, priority: ZONE_PRIORITY.line },
      { top: 560, bottom: 1300, priority: ZONE_PRIORITY.atomic },
    ];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(500);
  });

  it('leaves a heading with a picture behind when both cannot fit on one page', () => {
    const zones: KeepTogetherZone[] = [
      { top: 100, bottom: 1150, priority: ZONE_PRIORITY.heading },
      { top: 200, bottom: 1150, priority: ZONE_PRIORITY.atomic },
    ];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(200);
  });

  it('keeps a heading with its first line even past the usual limit', () => {
    // The heading's own keep-with-next zone gives up, the firmer one holds.
    const zones: KeepTogetherZone[] = [
      { top: 700, bottom: 1020, priority: ZONE_PRIORITY.heading },
      { top: 990, bottom: 1020, priority: ZONE_PRIORITY.line },
    ];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(700);
  });

  it('starts a page at its first line rather than on the margin above it', () => {
    const zones: KeepTogetherZone[] = [
      { top: 960, bottom: 990, priority: ZONE_PRIORITY.line },
      { top: 1020, bottom: 1050, priority: ZONE_PRIORITY.line },
    ];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(1020);
  });

  it('fits a picture on the next page when the break falls just above it', () => {
    // Starting the next page at 1000 would leave the 990px picture 10px short.
    const zones: KeepTogetherZone[] = [{ top: 1010, bottom: 2000, priority: ZONE_PRIORITY.atomic }];
    expect(computePageBreaks(3000, 1000, zones)).toEqual([0, 1010, 2010]);
  });

  it('keeps a long blank stretch at the top of a page', () => {
    const zones: KeepTogetherZone[] = [{ top: 1500, bottom: 1530, priority: ZONE_PRIORITY.line }];
    expect(computePageBreaks(2500, 1000, zones)[1]).toBe(1000);
  });

  it('starts a new page at each page break marker', () => {
    expect(computePageBreaks(2500, 1000, [], [], [600])).toEqual([0, 600, 1600]);
    expect(computePageBreaks(500, 1000, [], [], [300])).toEqual([0, 300]);
    expect(computePageBreaks(2500, 1000, [], [], [300, 700])).toEqual([0, 300, 700, 1700]);
  });

  it('adds no blank page for a marker where a page already starts or at the end', () => {
    expect(computePageBreaks(2500, 1000, [], [], [0, 1000])).toEqual([0, 1000, 2000]);
    expect(computePageBreaks(500, 1000, [], [], [500])).toEqual([0]);
  });

  it('leaves room for a repeated table header on continuation pages', () => {
    const header: RepeatableHeader = { top: 500, height: 40, bodyTop: 540, bottom: 2600 };
    // Page 2 starts inside the table, so it holds 960px of rows after the header.
    expect(computePageBreaks(3000, 1000, [], [header])).toEqual([0, 1000, 1960, 2920]);
  });
});

describe('headerForPage', () => {
  const header: RepeatableHeader = { top: 500, height: 40, bodyTop: 540, bottom: 2000 };

  it('repeats the header on a page that starts inside the table body', () => {
    expect(headerForPage(540, [header])).toBe(header);
    expect(headerForPage(1500, [header])).toBe(header);
  });

  it('does not repeat it before the body, after the table, or on the first page', () => {
    expect(headerForPage(520, [header])).toBeNull();
    expect(headerForPage(1999.5, [header])).toBeNull();
    expect(headerForPage(2000, [header])).toBeNull();
    expect(headerForPage(0, [{ ...header, top: -40, bodyTop: 0 }])).toBeNull();
  });
});

/** Give an element a fixed vertical box, as jsdom does no layout. */
function placeAt(el: Element, top: number, height: number) {
  el.getBoundingClientRect = () =>
    ({ top, bottom: top + height, height, left: 0, right: 600, width: 600, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
}

function tableDocument(borderCollapse: string) {
  const container = document.createElement('div');
  container.innerHTML = `<div class="preview-content"><table style="border-collapse: ${borderCollapse}">
    <thead><tr><th style="border: 1px solid">h</th></tr></thead>
    <tbody>
      <tr><td style="border: 1px solid">a</td></tr>
      <tr><td style="border: 2px solid">b</td></tr>
    </tbody></table></div>`;
  document.body.appendChild(container);
  placeAt(container, 100, 500);
  const rows = container.querySelectorAll('tr');
  placeAt(rows[0], 100, 40);
  placeAt(rows[1], 140, 40);
  placeAt(rows[2], 180, 40);
  return container;
}

describe('findRowEdges', () => {
  it('finds the line above every row but the first, with its border width', () => {
    const container = tableDocument('collapse');
    expect(findRowEdges(container)).toEqual([
      { y: 40, border: 1 },
      { y: 80, border: 2 },
    ]);
    container.remove();
  });

  it('finds none in tables with separate borders, whose rows hold their own', () => {
    const container = tableDocument('separate');
    expect(findRowEdges(container)).toEqual([]);
    container.remove();
  });
});

describe('findForcedBreaks', () => {
  it('breaks at the top of whatever follows each marker', () => {
    const container = document.createElement('div');
    container.innerHTML = `<div class="preview-content">
      <p>a</p><div class="page-break"></div><h2>b</h2>
      <blockquote><p>c</p><div class="page-break"></div></blockquote><p>d</p>
      <p>e</p><div class="page-break"></div></div>`;
    document.body.appendChild(container);
    placeAt(container, 100, 900);
    placeAt(container.querySelector('h2')!, 300, 40);
    placeAt(container.querySelectorAll('p')[2], 600, 40);
    expect(findForcedBreaks(container)).toEqual([200, 500]);
    container.remove();
  });
});

describe('closingBorderAt', () => {
  const edges = [
    { y: 40, border: 1 },
    { y: 80, border: 0.8 },
  ];

  it('reaches over the line when a page ends between rows', () => {
    expect(closingBorderAt(40, edges)).toBe(1);
    expect(closingBorderAt(80.2, edges)).toBe(0.8);
  });

  it('adds nothing when a page ends anywhere else', () => {
    expect(closingBorderAt(60, edges)).toBe(0);
    expect(closingBorderAt(41, edges)).toBe(0);
    expect(closingBorderAt(40, [])).toBe(0);
  });
});
