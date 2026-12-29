/**
 * Shared print-document plumbing.
 *
 * The on-screen paged preview and the generated PDF render the *same* document
 * inside an isolated iframe, using the geometry and CSS built here. Anything
 * that diverges between the two paths shows up as a "preview doesn't match the
 * PDF" bug, so both callers must go through these helpers instead of deriving
 * page geometry or styles locally.
 */

import { getContentStyles } from '@/lib/markdown/contentStyles';
import { getPaperDimensions, mmToPx } from './paperSizes';
import { generateElementStylesCss } from '@/lib/themes';
import { buildFontFaceCss } from '@/lib/fonts/fontFace';
import { cleanTitle } from './headerFooter';
import type {
  CustomFont,
  GlobalStyles,
  ElementStyle,
  ElementStyles,
  EditableElement,
} from '@/types/style';
import type { PrintSettings } from '@/types/print';

/**
 * Space (mm) the header or footer takes from the page inside the margins:
 * its line of text and a gap of about 3.5mm between it and the body text.
 */
export const HEADER_FOOTER_HEIGHT_MM = 8;

/** Header/footer text size, in points. */
export const HEADER_FOOTER_FONT_SIZE_PT = 9;

/**
 * Line-box height (mm) of a rendered header/footer line.
 * 1.4x the font size, matching a normal line box.
 */
export const HEADER_FOOTER_LINE_HEIGHT_MM =
  (HEADER_FOOTER_FONT_SIZE_PT * 1.4 * 25.4) / 72;

/**
 * Distance (mm) from the top margin to the header text's vertical centre:
 * the header line sits right at the margin, the gap below it.
 */
export const HEADER_BASELINE_OFFSET_MM = HEADER_FOOTER_LINE_HEIGHT_MM / 2;

/** Distance (mm) above the bottom margin of the footer text's vertical centre. */
export const FOOTER_BASELINE_OFFSET_MM = HEADER_FOOTER_LINE_HEIGHT_MM / 2;

/** The element both paths measure and render: a block child of `<body>`. */
export const PRINT_ROOT_CLASS = 'print-root';

export interface PrintColors {
  background: string;
  text: string;
  link: string;
  codeBackground: string;
  headerFooter: string;
}

/**
 * Resolve the palette for a print run.
 *
 * With `includeBackground` off the document falls back to plain black-on-white
 * so it stays readable on paper.
 */
export function resolvePrintColors(
  styles: GlobalStyles,
  includeBackground: boolean
): PrintColors {
  if (!includeBackground) {
    return {
      background: '#ffffff',
      text: '#1a1a1a',
      link: '#0366d6',
      codeBackground: '#f5f5f5',
      headerFooter: '#666666',
    };
  }

  return {
    background: styles.backgroundColor,
    text: styles.textColor,
    link: styles.linkColor,
    codeBackground: styles.codeBackground,
    headerFooter: styles.textColor,
  };
}

export interface PrintGeometry {
  paperWidthMm: number;
  paperHeightMm: number;
  paperWidthPx: number;
  paperHeightPx: number;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  headerHeightMm: number;
  footerHeightMm: number;
  /** Y offset (mm) where page content starts, below the margin and header. */
  contentTopMm: number;
  contentWidthMm: number;
  contentWidthPx: number;
  pageContentHeightMm: number;
  pageContentHeightPx: number;
}

/** Derive every page measurement from the print settings. */
export function getPrintGeometry(settings: PrintSettings): PrintGeometry {
  const { width, height } = getPaperDimensions(settings.paperSize, settings.orientation);
  const { top, right, bottom, left } = settings.margins;

  const headerHeightMm = settings.header.enabled ? HEADER_FOOTER_HEIGHT_MM : 0;
  const footerHeightMm = settings.footer.enabled ? HEADER_FOOTER_HEIGHT_MM : 0;

  const contentWidthMm = width - left - right;
  const pageContentHeightMm = height - top - bottom - headerHeightMm - footerHeightMm;

  return {
    paperWidthMm: width,
    paperHeightMm: height,
    paperWidthPx: mmToPx(width),
    paperHeightPx: mmToPx(height),
    marginTopMm: top,
    marginRightMm: right,
    marginBottomMm: bottom,
    marginLeftMm: left,
    headerHeightMm,
    footerHeightMm,
    contentTopMm: top + headerHeightMm,
    contentWidthMm,
    contentWidthPx: mmToPx(contentWidthMm),
    pageContentHeightMm,
    pageContentHeightPx: mmToPx(pageContentHeightMm),
  };
}

export interface PrintDocumentOptions {
  /** Sanitized markdown HTML. */
  html: string;
  /**
   * Document title. The browser offers this as the filename when the user
   * saves the print output as a PDF, so an empty title would save the file as
   * "about:blank".
   */
  title: string;
  geometry: PrintGeometry;
  colors: PrintColors;
  styles: GlobalStyles;
  elementStyles: ElementStyles;
  /**
   * Uploaded fonts. The iframe is a separate document, so the app's
   * `@font-face` rules don't reach it — they have to be re-declared here or
   * the selected font silently falls back.
   */
  customFonts: CustomFont[];
  /** When false the document is rendered monochrome, but keeps its layout. */
  includeBackground: boolean;
  /** Extra CSS appended after the shared rules (paged-preview chrome). */
  extraCss?: string;
}

/**
 * Build the complete document written into a print iframe.
 *
 * `<body>` holds a single `.print-root` block so content height and margin
 * collapsing behave identically in both paths.
 */
export function buildPrintDocument(options: PrintDocumentOptions): string {
  const {
    html,
    title,
    geometry,
    colors,
    styles,
    elementStyles,
    customFonts,
    includeBackground,
    extraCss,
  } = options;

  const baseCss = getContentStyles({
    linkColor: colors.link,
    codeBackground: colors.codeBackground,
    textColor: colors.text,
    // Without backgrounds the page is plain black-on-white, so a dark code
    // theme would print as light text on nothing; fall back to auto.
    codeTheme: includeBackground ? styles.codeTheme : 'auto',
  });

  const elementCss = generateElementStylesCss(
    includeBackground ? elementStyles : toMonochrome(elementStyles)
  );

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${escapeHtml(cleanTitle(title))}</title><style>
${buildFontFaceCss(customFonts)}
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { background-color: ${colors.background}; }
.${PRINT_ROOT_CLASS} {
  width: ${geometry.contentWidthPx}px;
  background-color: ${colors.background};
  color: ${colors.text};
  font-family: ${styles.fontFamily};
  font-size: ${styles.fontSize}px;
  line-height: ${styles.lineHeight};
}
${baseCss}
${elementCss}
${extraCss ?? ''}
</style></head>
<body><div class="${PRINT_ROOT_CLASS}"><div class="preview-content">${html}</div></div></body></html>`;
}

/** Escape text for interpolation into the document's markup. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Element-style properties that carry colour rather than layout. */
const COLOR_PROPERTIES: readonly (keyof ElementStyle)[] = [
  'color',
  'backgroundColor',
  'borderColor',
  'borderBottomColor',
];

/**
 * Drop colour from element styles while keeping layout intact.
 *
 * Printing without the background should make the document monochrome, not
 * discard the preset entirely: sizes, spacing and border widths still decide
 * where the page breaks fall, and a preset that turned a base border *off*
 * must keep doing so. Borders left without a colour fall back to
 * `currentColor`, so they stay visible in black.
 */
export function toMonochrome(styles: ElementStyles): ElementStyles {
  const result: ElementStyles = {};

  for (const [element, style] of Object.entries(styles) as [
    EditableElement,
    ElementStyle | undefined,
  ][]) {
    if (!style) continue;

    const stripped: ElementStyle = { ...style };
    for (const property of COLOR_PROPERTIES) {
      // 'transparent' is no colour but a base fill turned off; without it a
      // plain table would print with the base header fill and stripes.
      if (stripped[property] !== 'transparent') delete stripped[property];
    }
    result[element] = stripped;
  }

  return result;
}

/**
 * Scale tables wider than the page down to the page's width.
 *
 * A table whose columns can't wrap any narrower — long paths, inline code,
 * URLs — grows past the right margin, and on paper that part is cut off.
 * `zoom` shrinks the whole table, text, padding and borders alike, and unlike
 * a transform it changes the layout size too, so page breaks are measured on
 * the table as printed.
 */
export function fitWideTables(root: HTMLElement): void {
  const view = root.ownerDocument.defaultView;
  if (!view) return;

  const box = root.getBoundingClientRect();
  const right = box.left + root.clientLeft + root.clientWidth - parseFloat(view.getComputedStyle(root).paddingRight || '0');

  root.querySelectorAll<HTMLTableElement>('table').forEach((table) => {
    // A nested table shrinks with its outer one.
    if (table.parentElement?.closest('table')) return;
    // Zooming can re-wrap the cells, so settle over a few passes.
    for (let pass = 0; pass < 3; pass++) {
      const rect = table.getBoundingClientRect();
      const room = right - rect.left;
      if (rect.width === 0 || room <= 0 || rect.width <= room + 1) return;
      const zoom = parseFloat(table.style.zoom) || 1;
      table.style.zoom = String((zoom * room) / rect.width);
    }
  });
}

/** Below this share of its size code is too small to read; past it, long lines wrap instead. */
const MIN_CODE_SCALE = 0.5;

/** A code block's own inline styles, from before fitWideCode last changed them. */
const unfittedCode = new WeakMap<HTMLElement, { fontSize: string; whiteSpace: string; overflowWrap: string }>();

/**
 * Shrink code blocks whose longest line is wider than the page.
 *
 * A scrolling code block would hide its overflow on screen, and on paper
 * whatever runs past the right edge would be cut off. Scale the block's font —
 * and with it the padding, which is in em — until its longest line fits. A
 * line so long the code would end up below half size wraps instead, at half
 * size. Blocks flagged "wrap" ("```js wrap") wrap their lines and never need
 * it.
 *
 * Safe to run again, as the screen preview does when its width changes: it
 * first undoes the last fit.
 */
export function fitWideCode(root: HTMLElement): void {
  const view = root.ownerDocument.defaultView;
  if (!view) return;

  const blocks = Array.from(root.querySelectorAll<HTMLElement>('pre'));
  // Undo every block before measuring any, so the page lays out once.
  for (const pre of blocks) {
    const own = unfittedCode.get(pre);
    if (!own) continue;
    Object.assign(pre.style, own);
    unfittedCode.delete(pre);
  }

  blocks.forEach((pre) => {
    const fits = () => pre.clientWidth === 0 || pre.scrollWidth <= pre.clientWidth + 1;
    if (fits()) return;
    const { fontSize, whiteSpace, overflowWrap } = pre.style;
    unfittedCode.set(pre, { fontSize, whiteSpace, overflowWrap });
    const minSize = parseFloat(view.getComputedStyle(pre).fontSize) * MIN_CODE_SCALE;
    // Shrinking can shift the line widths a little, so settle over a few passes.
    for (let pass = 0; pass < 3 && !fits(); pass++) {
      const size = (parseFloat(view.getComputedStyle(pre).fontSize) * pre.clientWidth) / pre.scrollWidth;
      if (size < minSize) {
        pre.style.fontSize = `${minSize}px`;
        pre.style.whiteSpace = 'pre-wrap';
        pre.style.overflowWrap = 'anywhere';
        return;
      }
      pre.style.fontSize = `${size}px`;
    }
  });
}

/**
 * Shrink display formulas that are still wider than the page.
 *
 * Long formulas wrap at their operators (lib/markdown/mathWrap.ts), but a
 * single term wider than the page — a big fraction or matrix — can't. On
 * screen it scrolls; on paper the overflow would simply be cut off, so scale
 * its font down until it fits.
 */
export function fitWideMath(root: HTMLElement): void {
  const view = root.ownerDocument.defaultView;
  if (!view) return;

  root.querySelectorAll<HTMLElement>('.math-block, .math-display').forEach((el) => {
    // Shrinking can re-wrap the pieces, so settle over a few passes.
    for (let pass = 0; pass < 3; pass++) {
      if (el.clientWidth === 0 || el.scrollWidth <= el.clientWidth + 1) return;
      const fontSize = parseFloat(view.getComputedStyle(el).fontSize);
      el.style.fontSize = `${(fontSize * el.clientWidth) / el.scrollWidth}px`;
    }
  });
}

/**
 * Wait until an iframe document is ready to measure: fonts settled and images
 * decoded. Falls back to `timeoutMs` so a slow remote image can't hang export.
 */
export async function waitForPrintDocument(doc: Document, timeoutMs = 3000): Promise<void> {
  const pending: Promise<unknown>[] = [];

  const fontSet = (doc as Document & { fonts?: FontFaceSet }).fonts;
  if (fontSet?.ready) pending.push(fontSet.ready);

  doc.querySelectorAll('img').forEach((img) => {
    if (img.complete) return;
    pending.push(
      new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      })
    );
  });

  if (pending.length === 0) return;

  await Promise.race([
    Promise.all(pending),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}
