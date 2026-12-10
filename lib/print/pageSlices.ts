/**
 * What each printed page draws of the measured document.
 *
 * The paginator (components/print/PagedPreview.tsx) shows every page through a
 * window onto a copy of the measured document. Copying the whole document for
 * every page makes a long document's print preview slow and heavy, and leaves
 * every id in it once per page, so links and diagram arrowheads can resolve
 * to a copy that isn't drawn. These helpers pick the blocks a page needs and
 * the one page each anchor belongs to.
 */

/** Where a top-level block of the document sits (px from the document top). */
export interface BlockExtent {
  top: number;
  bottom: number;
}

/**
 * How far past a page's window to keep blocks: ink can reach a little outside
 * its block's box (a tall glyph, an accent, a border drawn half outside).
 */
export const SLICE_OVERDRAW_PX = 48;

/**
 * The first and last of `blocks` (in document order) that reach into the
 * range [from, to), or null when none does.
 */
export function blocksInRange(blocks: BlockExtent[], from: number, to: number): [number, number] | null {
  let first = -1;
  let last = -1;
  for (let i = 0; i < blocks.length; i++) {
    const { top, bottom } = blocks[i];
    if (top >= to) break;
    if (bottom > from || (bottom === top && top >= from)) {
      if (first < 0) first = i;
      last = i;
    }
  }
  return first < 0 ? null : [first, last];
}

/**
 * Whether an anchor starting at `top` belongs to the page window
 * [pageTop, pageBottom): the page its start is printed on. Every anchor
 * belongs to exactly one page, so a link to it lands there.
 */
export function anchorOnPage(top: number, pageTop: number, pageBottom: number): boolean {
  return top >= pageTop - 0.5 && top < pageBottom - 0.5;
}
