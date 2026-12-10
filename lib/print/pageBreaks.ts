/**
 * Smart page-break utilities for PDF generation.
 *
 * The print document is laid out as one long column and then cut into pages
 * (components/print/PagedPreview.tsx). These helpers decide where the cuts go
 * so nothing is sliced through the middle: lines of text, table rows, images
 * and formulas stay whole, a table header stays with its first row and a
 * heading with what follows it. A table that runs onto the next page repeats
 * its header row at the top of that page.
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
  /** A line of text, an image, a formula: cutting it slices the ink in half. */
  atomic: 2,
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

/**
 * Scan a container DOM element for zones that should stay together:
 *  - every line of text, and every image, diagram and formula
 *  - every table row
 *  - table header + first body row, and headings + their next sibling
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
    for (const rect of Array.from(range.getClientRects())) add(rect, ZONE_PRIORITY.atomic);
  }

  contentEl.querySelectorAll(ATOMIC_SELECTOR).forEach((el) => {
    add(el.getBoundingClientRect(), ZONE_PRIORITY.atomic);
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

  // Headings: keep with next sibling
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
 * @returns Array of Y offsets (px) where each page starts. First element is always 0.
 */
export function computePageBreaks(
  totalHeight: number,
  pageHeight: number,
  zones: KeepTogetherZone[],
  headers: RepeatableHeader[] = []
): number[] {
  const breaks: number[] = [0];

  // Maximum we can shift a break backwards (25% of page height)
  const maxShift = pageHeight * 0.25;
  const priorities = [ZONE_PRIORITY.keepWithNext, ZONE_PRIORITY.row, ZONE_PRIORITY.atomic];

  for (;;) {
    const pageTop = breaks[breaks.length - 1];
    const capacity = pageHeight - (headerForPage(pageTop, headers)?.height ?? 0);
    const idealNext = pageTop + capacity;
    if (idealNext >= totalHeight) break;

    // Respect every zone if that costs at most maxShift; otherwise give up
    // the weakest kind and try again. Failing all, cut at the ideal point.
    let breakAt = idealNext;
    for (const minPriority of priorities) {
      const candidate = retreatOutOfZones(idealNext, zones, minPriority, idealNext - maxShift);
      if (candidate !== null && candidate > pageTop) {
        breakAt = candidate;
        break;
      }
    }

    breaks.push(breakAt);
  }

  return breaks;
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
