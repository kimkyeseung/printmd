/**
 * Smart page-break utilities for PDF generation.
 *
 * The print document is laid out as one long column and then cut into pages
 * (components/print/PagedPreview.tsx). These helpers decide where the cuts go
 * so nothing is sliced through the middle: lines of text, table rows, images
 * and formulas stay whole, a table header stays with its first row and a
 * heading with what follows it. A table that runs onto the next page repeats
 * its header row at the top of that page, and a page break marker in the
 * document always starts a new page.
 */

/**
 * How strongly a zone resists being cut, weakest first. When no break keeps
 * every zone whole, the weakest are given up first.
 */
export const ZONE_PRIORITY = {
  /** Keep-with-next: a heading with its content, a table header with its first row. */
  keepWithNext: 0,
  /** A table row, given up only when it's too tall to move to the next page. */
  row: 1,
  /** A line of text, or the edge of a box: cutting it slices the ink in half. */
  line: 2,
  /**
   * A heading with the first line or picture after it. A heading alone at the
   * foot of a page is moved over even when that leaves a large gap.
   */
  heading: 3,
  /**
   * An image, diagram or formula. Drawn only whole: one that fits on a page is
   * moved to the next however much room that leaves behind.
   */
  atomic: 4,
} as const;

/** A vertical range (in pixels) that should not be split across pages. */
export interface KeepTogetherZone {
  top: number;
  bottom: number;
  /** One of ZONE_PRIORITY; keep-with-next when left out. */
  priority?: number;
}

/** A table header, repeated at the top of every page its table continues on. */
export interface RepeatableHeader {
  /** Where the header rows sit in the document. */
  top: number;
  height: number;
  /** The table's body: a page that starts inside [bodyTop, bottom) repeats the header. */
  bodyTop: number;
  bottom: number;
}

/** Elements that can only be drawn whole. */
const ATOMIC_SELECTOR = 'img, svg, math, video, canvas, iframe, input, hr';

/** Blocks that may be drawn as a box: a border or background around their content. */
const BOX_SELECTOR = 'h1, h2, h3, h4, h5, h6, blockquote, pre, details, nav, aside, section, figure, div';

/**
 * Scan a container DOM element for zones that should stay together:
 *  - every line of text, and every image, diagram and formula
 *  - the top and bottom edge of every box (a callout, quote, code block), each
 *    with the line next to it, so no page starts or ends on a sliver of box
 *  - every table row
 *  - table header + first body row
 *  - headings + their next sibling, and more firmly + the first line after
 *
 * Returns zones in DOM-pixel coordinates relative to the container top.
 */
export function findKeepTogetherZones(
  container: HTMLElement,
  maxZoneHeight: number
): KeepTogetherZone[] {
  const contentEl = container.querySelector('.preview-content');
  if (!contentEl) return [];

  const containerTop = container.getBoundingClientRect().top;
  const zones: KeepTogetherZone[] = [];
  const add = (rect: { top: number; bottom: number }, priority: number) => {
    if (rect.bottom - rect.top <= 0) return;
    zones.push({ top: rect.top - containerTop, bottom: rect.bottom - containerTop, priority });
  };

  // Lines of text: a range over a text node yields one rect per line it spans.
  const doc = container.ownerDocument;
  const walker = doc.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.nodeValue || !/\S/.test(node.nodeValue)) continue;
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) add(rect, ZONE_PRIORITY.line);
  }

  contentEl.querySelectorAll(ATOMIC_SELECTOR).forEach((el) => {
    add(el.getBoundingClientRect(), ZONE_PRIORITY.atomic);
  });

  // What's drawn inside, top to bottom: the boxes and headings below look up
  // the first and last of it.
  const ink = zones.slice().sort((a, b) => a.top - b.top);
  const firstInkFrom = (y: number) => {
    let lo = 0;
    let hi = ink.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ink[mid].top < y) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  // Boxes: keep the top edge with the first line inside and the bottom edge
  // with the last, so a page never ends on a box's top border and padding or
  // starts on its bottom ones.
  const view = doc.defaultView;
  contentEl.querySelectorAll(BOX_SELECTOR).forEach((el) => {
    if (!view || !isDrawnAsBox(view.getComputedStyle(el))) return;
    const box = el.getBoundingClientRect();
    const top = box.top - containerTop;
    const bottom = box.bottom - containerTop;
    let first: KeepTogetherZone | null = null;
    let last: KeepTogetherZone | null = null;
    for (let i = firstInkFrom(top - 0.5); i < ink.length && ink[i].top < bottom; i++) {
      if (ink[i].bottom > bottom + 0.5) continue;
      first ??= ink[i];
      if (!last || ink[i].bottom > last.bottom) last = ink[i];
    }
    if (!first || !last) {
      zones.push({ top, bottom, priority: ZONE_PRIORITY.line });
      return;
    }
    zones.push({ top, bottom: first.bottom, priority: ZONE_PRIORITY.line });
    zones.push({ top: last.top, bottom, priority: ZONE_PRIORITY.line });
  });

  // Headings: never the last thing on a page. Keep each with the first line,
  // picture or box edge after it.
  contentEl.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
    const rect = heading.getBoundingClientRect();
    const next = ink[firstInkFrom(rect.bottom - containerTop - 0.5)];
    if (next) {
      zones.push({ top: rect.top - containerTop, bottom: next.bottom, priority: ZONE_PRIORITY.heading });
    }
  });

  contentEl.querySelectorAll('tr').forEach((row) => {
    add(row.getBoundingClientRect(), ZONE_PRIORITY.row);
  });

  // Tables: keep thead + first body row together
  contentEl.querySelectorAll('table').forEach((table) => {
    const thead = table.querySelector('thead');
    const firstRow =
      table.querySelector('tbody tr:first-child') ??
      table.querySelector('tr:nth-child(2)');
    if (thead && firstRow) {
      const top = thead.getBoundingClientRect().top - containerTop;
      const bottom = firstRow.getBoundingClientRect().bottom - containerTop;
      if (bottom - top <= maxZoneHeight) {
        zones.push({ top, bottom, priority: ZONE_PRIORITY.keepWithNext });
      }
    }
  });

  // Headings: keep with the next sibling too, when that costs little.
  contentEl.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
    const next = heading.nextElementSibling;
    if (next) {
      const top = heading.getBoundingClientRect().top - containerTop;
      const nextBottom = next.getBoundingClientRect().bottom - containerTop;
      const bottom = Math.min(nextBottom, top + maxZoneHeight);
      zones.push({ top, bottom, priority: ZONE_PRIORITY.keepWithNext });
    }
  });

  return zones;
}

/** Whether a block paints a border or background around its content. */
function isDrawnAsBox(style: CSSStyleDeclaration): boolean {
  const painted = (color: string) => color !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(color);
  return (
    parseFloat(style.borderTopWidth) > 0 ||
    parseFloat(style.borderBottomWidth) > 0 ||
    painted(style.backgroundColor) ||
    style.backgroundImage !== 'none'
  );
}

/**
 * Where the document's page break markers (lib/markdown/extensions.ts) start
 * a new page: at the top of whatever follows each one. A marker with nothing
 * after it starts no page.
 */
export function findForcedBreaks(container: HTMLElement, markerSelector = '.page-break'): number[] {
  const contentEl = container.querySelector('.preview-content');
  if (!contentEl) return [];

  const containerTop = container.getBoundingClientRect().top;
  const breaks: number[] = [];
  contentEl.querySelectorAll(markerSelector).forEach((marker) => {
    let el: Element = marker;
    while (!el.nextElementSibling && el.parentElement && el.parentElement !== contentEl) {
      el = el.parentElement;
    }
    const next = el.nextElementSibling;
    if (next) breaks.push(next.getBoundingClientRect().top - containerTop);
  });
  return breaks.sort((a, b) => a - b);
}

/**
 * Find the table headers to repeat when a table continues on the next page.
 * Headers taller than `maxHeaderHeight` aren't repeated: they would leave too
 * little room for the rows.
 */
export function findRepeatableHeaders(
  container: HTMLElement,
  maxHeaderHeight: number
): RepeatableHeader[] {
  const contentEl = container.querySelector('.preview-content');
  if (!contentEl) return [];

  const containerTop = container.getBoundingClientRect().top;
  const headers: RepeatableHeader[] = [];

  contentEl.querySelectorAll('table').forEach((table) => {
    const thead = table.querySelector('thead');
    if (!thead) return;
    const head = thead.getBoundingClientRect();
    if (head.height <= 0 || head.height > maxHeaderHeight) return;
    headers.push({
      top: head.top - containerTop,
      height: head.height,
      bodyTop: head.bottom - containerTop,
      bottom: table.getBoundingClientRect().bottom - containerTop,
    });
  });

  return headers;
}

/**
 * The header to repeat on a page that starts at `pageTop`, if that page
 * continues a table. The first page never repeats one.
 */
export function headerForPage(
  pageTop: number,
  headers: RepeatableHeader[]
): RepeatableHeader | null {
  if (pageTop <= 0) return null;
  // 1px of slack: a break that lands on the table's last border isn't a continuation.
  return headers.find((h) => pageTop >= h.bodyTop && pageTop < h.bottom - 1) ?? null;
}

/** The line between two rows of a table, where a page may end. */
export interface RowEdge {
  /** Where the next row starts (px from the container top). */
  y: number;
  /** Width of the border drawn on the line; part of it lies below `y`. */
  border: number;
}

/**
 * Find the lines between table rows. With collapsed borders the line between
 * two rows straddles the boundary, so a page cut exactly there drops the lower
 * half of it and the table looks torn off rather than closed. Tables with
 * separate borders keep each row's border inside the row and need nothing.
 */
export function findRowEdges(container: HTMLElement): RowEdge[] {
  const contentEl = container.querySelector('.preview-content');
  const view = container.ownerDocument.defaultView;
  if (!contentEl || !view) return [];

  const containerTop = container.getBoundingClientRect().top;
  const edges: RowEdge[] = [];

  contentEl.querySelectorAll('table').forEach((table) => {
    if (view.getComputedStyle(table).borderCollapse !== 'collapse') return;
    Array.from(table.rows).slice(1).forEach((row) => {
      const border = Math.max(
        0,
        ...Array.from(row.cells).map((cell) => parseFloat(view.getComputedStyle(cell).borderTopWidth) || 0),
      );
      if (border > 0) edges.push({ y: row.getBoundingClientRect().top - containerTop, border });
    });
  });

  return edges;
}

/**
 * How far past a break at `y` a page should reach to show the whole line
 * that closes the table there: the border's width when `y` is a line between
 * rows, otherwise 0.
 */
export function closingBorderAt(y: number, edges: RowEdge[]): number {
  return edges.find((edge) => Math.abs(edge.y - y) < 0.5)?.border ?? 0;
}

/**
 * Compute page-break Y positions that avoid splitting keep-together zones.
 *
 * @param totalHeight  Total content height (px)
 * @param pageHeight   Ideal page content height (px)
 * @param zones        Keep-together zones (px)
 * @param headers      Table headers repeated on continuation pages (px); each
 *                     takes its height from the page it's repeated on
 * @param forced       Where a page break marker starts a new page (px)
 * @returns Array of Y offsets (px) where each page starts. First element is always 0.
 */
export function computePageBreaks(
  totalHeight: number,
  pageHeight: number,
  zones: KeepTogetherZone[],
  headers: RepeatableHeader[] = [],
  forced: number[] = []
): number[] {
  const breaks: number[] = [0];

  // Maximum we can shift a break backwards (25% of page height)
  const maxShift = pageHeight * 0.25;
  const priorities = [ZONE_PRIORITY.keepWithNext, ZONE_PRIORITY.row, ZONE_PRIORITY.line];

  for (;;) {
    const pageTop = breaks[breaks.length - 1];
    const capacity = pageHeight - (headerForPage(pageTop, headers)?.height ?? 0);
    const idealNext = pageTop + capacity;

    // A page break marker on this page ends it there. (1px of slack: a
    // marker right where the page already starts adds no blank page.)
    const marker = forced.find((y) => y > pageTop + 1 && y < totalHeight);
    if (marker !== undefined && marker <= idealNext) {
      breaks.push(marker);
      continue;
    }
    if (idealNext >= totalHeight) break;

    // Respect every zone if that costs at most maxShift; otherwise give up
    // the weakest kind and try again.
    let breakAt: number | null = null;
    for (const minPriority of priorities) {
      const candidate = retreatOutOfZones(idealNext, zones, minPriority, idealNext - maxShift);
      if (candidate !== null && candidate > pageTop) {
        breakAt = candidate;
        break;
      }
    }

    // Still inside a heading, picture or formula: move it, with the heading
    // above it, to the next page however far that is, if it fits there. (A
    // fresh page: this one may have lost room to a repeated table header.)
    if (breakAt === null) {
      const movable = zones.filter((zone) => zone.bottom - zone.top <= pageHeight);
      for (const minPriority of [ZONE_PRIORITY.heading, ZONE_PRIORITY.atomic]) {
        const candidate = retreatOutOfZones(idealNext, movable, minPriority, pageTop + 1);
        if (candidate !== null) {
          breakAt = candidate;
          break;
        }
      }
    }

    // Failing all, cut at the ideal point.
    breaks.push(skipBlankStart(breakAt ?? idealNext, zones, pageHeight * 0.1));
  }

  return breaks;
}

/**
 * Move a break that falls in the space between two blocks down to where the
 * next one starts, if that's within `maxGap`. A page then starts at its first
 * line or picture rather than on a margin, which only takes room from it and
 * can push a picture that would just fit onto a page of its own.
 */
function skipBlankStart(y: number, zones: KeepTogetherZone[], maxGap: number): number {
  let next = Infinity;
  for (const zone of zones) {
    // Only what's drawn: rows, lines, box edges and pictures.
    const priority = zone.priority ?? ZONE_PRIORITY.keepWithNext;
    if (priority === ZONE_PRIORITY.keepWithNext || priority === ZONE_PRIORITY.heading) continue;
    if (zone.top < y - 0.5 && zone.bottom > y + 0.5) return y;
    if (zone.top >= y - 0.5 && zone.top < next) next = zone.top;
  }
  return next - y <= maxGap ? Math.max(y, next) : y;
}

/**
 * Move `y` up until it lies outside every zone of at least `minPriority`,
 * stopping at a zone's top edge (a break there is clean). Returns null when
 * that would go above `floor`.
 */
function retreatOutOfZones(
  y: number,
  zones: KeepTogetherZone[],
  minPriority: number,
  floor: number
): number | null {
  for (;;) {
    let next = y;
    for (const zone of zones) {
      if ((zone.priority ?? 0) < minPriority) continue;
      if (zone.top < y && zone.bottom > y && zone.top < next) next = zone.top;
    }
    if (next === y) return y;
    if (next < floor) return null;
    y = next;
  }
}
