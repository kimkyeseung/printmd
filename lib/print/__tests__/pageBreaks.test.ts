import { describe, it, expect } from 'vitest';
import {
  computePageBreaks,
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
