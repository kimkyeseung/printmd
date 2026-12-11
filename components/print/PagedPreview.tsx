'use client';

import { useEffect, useImperativeHandle, useRef, useState, useMemo } from 'react';
import { parseMarkdown } from '@/lib/markdown/parser';
import { useLocalImageHtml } from '@/hooks/useLocalImages';
import { useMermaidHtml } from '@/hooks/useMermaid';
import { sanitizeHtml } from '@/lib/markdown/sanitizer';
import { useStyleStore } from '@/stores';
import { mmToPx } from '@/lib/print/paperSizes';
import {
  findForcedBreaks,
  findKeepTogetherZones,
  findRepeatableHeaders,
  findRowEdges,
  computePageBreaks,
  closingBorderAt,
  headerForPage,
  type RepeatableHeader,
  type RowEdge,
} from '@/lib/print/pageBreaks';
import { extractTitle, resolveTemplate } from '@/lib/print/headerFooter';
import { anchorOnPage, blocksInRange, SLICE_OVERDRAW_PX, type BlockExtent } from '@/lib/print/pageSlices';
import {
  buildPrintDocument,
  fitWideCode,
  fitWideMath,
  fitWideTables,
  getPrintGeometry,
  resolvePrintColors,
  waitForPrintDocument,
  HEADER_BASELINE_OFFSET_MM,
  FOOTER_BASELINE_OFFSET_MM,
  HEADER_FOOTER_FONT_SIZE_PT,
  HEADER_FOOTER_LINE_HEIGHT_MM,
  PRINT_ROOT_CLASS,
} from '@/lib/print/printDocument';
import type { GlobalStyles } from '@/types/style';
import type { PrintSettings, HeaderFooterConfig } from '@/types/print';
import { useAppStrings, format } from '@/lib/i18n/appStrings';

export interface PagedPreviewHandle {
  /**
   * Send the paged document to the browser's print pipeline. Returns false if
   * pagination hasn't finished yet, so the caller can decline rather than
   * printing a half-built document. `onAfterPrint` runs once the print dialog
   * has closed, printed or not.
   */
  print: (onAfterPrint?: () => void) => boolean;
}

interface PagedPreviewProps {
  markdown: string;
  styles: GlobalStyles;
  settings: PrintSettings;
  ref?: React.Ref<PagedPreviewHandle>;
  /** Called each time the pages are laid out and ready to print. */
  onRendered?: (pageCount: number) => void;
}

/** Gap (px) between page sheets in the preview. */
const PAGE_GAP_PX = 20;

/**
 * Paged print preview — and the document that actually gets printed.
 *
 * The sheets rendered here are what the browser prints: `print()` hands this
 * iframe to the print pipeline, so the output is the preview, laid out by the
 * same `buildPrintDocument` + `computePageBreaks` the user is looking at.
 * Printing the live document (rather than rasterising it) keeps the text as
 * real text — selectable, searchable, and rendered with the fonts the iframe
 * already has, including uploaded ones.
 */
export function PagedPreview({ markdown, styles, settings, ref, onRendered }: PagedPreviewProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const elementStyles = useStyleStore((state) => state.elementStyles);
  const customFonts = useStyleStore((state) => state.customFonts);

  // Collapsible blocks print open: a closed <details> would leave its content
  // out of the PDF.
  const html = useMermaidHtml(
    useLocalImageHtml(
      useMemo(() => sanitizeHtml(parseMarkdown(markdown)).replace(/<details(?![^>]*\sopen)/g, '<details open'), [markdown]),
    ),
  );
  const docTitle = useMemo(() => extractTitle(markdown), [markdown]);
  const geometry = useMemo(() => getPrintGeometry(settings), [settings]);
  const colors = useMemo(
    () => resolvePrintColors(styles, settings.includeBackground),
    [styles, settings.includeBackground]
  );

  const docHtml = useMemo(
    () =>
      buildPrintDocument({
        html,
        title: docTitle,
        geometry,
        colors,
        styles,
        elementStyles,
        customFonts,
        includeBackground: settings.includeBackground,
        extraCss: buildPagedCss(geometry, colors.background),
      }),
    [
      html,
      docTitle,
      geometry,
      colors,
      styles,
      elementStyles,
      customFonts,
      settings.includeBackground,
    ]
  );

  /**
   * Everything one pagination pass needs. Its identity doubles as the cache key
   * for the rendered result, so `isRendering` is derived during render instead
   * of being toggled from inside the effect.
   */
  const plan = useMemo(
    () => ({
      docHtml,
      geometry,
      settings,
      docTitle,
      headerFooterColor: colors.headerFooter,
    }),
    [docHtml, geometry, settings, docTitle, colors.headerFooter]
  );

  const [rendered, setRendered] = useState<{ plan: unknown; pageCount: number } | null>(null);
  // Read from the pagination effect, which reruns only when the plan changes.
  const onRenderedRef = useRef(onRendered);
  useEffect(() => {
    onRenderedRef.current = onRendered;
  });
  const t = useAppStrings().print;
  const isRendering = rendered === null || rendered.plan !== plan;

  useImperativeHandle(
    ref,
    () => ({
      print: (onAfterPrint) => {
        const win = frameRef.current?.contentWindow;
        if (!win || isRendering) return false;
        if (onAfterPrint) win.addEventListener('afterprint', onAfterPrint, { once: true });
        // focus() first: Safari prints the top document otherwise.
        win.focus();
        win.print();
        return true;
      },
    }),
    [isRendering]
  );

  useEffect(() => {
    const frame = frameRef.current;
    const doc = frame?.contentDocument;
    if (!frame || !doc) return;

    let cancelled = false;

    doc.open();
    doc.write(plan.docHtml);
    doc.close();

    const paginate = async () => {
      await waitForPrintDocument(doc);
      if (cancelled) return;

      const root = doc.querySelector<HTMLElement>(`.${PRINT_ROOT_CLASS}`);
      if (!root) return;

      const { geometry: geo } = plan;

      // Paper has no scrollbar: shrink code, tables and formulas too wide to
      // wrap so they fit across the page.
      fitWideCode(root);
      fitWideTables(root);
      fitWideMath(root);

      const contentHeightPx = root.scrollHeight;
      const zones = findKeepTogetherZones(root, geo.pageContentHeightPx * 0.4);
      const headers = findRepeatableHeaders(root, geo.pageContentHeightPx * 0.25);
      const breaks = computePageBreaks(
        contentHeightPx,
        geo.pageContentHeightPx,
        zones,
        headers,
        findForcedBreaks(root),
      );

      renderPages(doc, root, breaks, headers, findRowEdges(root), plan);
      if (cancelled) return;

      frame.style.height = `${
        breaks.length * geo.paperHeightPx + (breaks.length - 1) * PAGE_GAP_PX
      }px`;
      setRendered({ plan, pageCount: breaks.length });
      onRenderedRef.current?.(breaks.length);
    };

    void paginate();

    return () => {
      cancelled = true;
    };
  }, [plan]);

  return (
    <div className="paged-preview relative flex flex-col items-center gap-3">
      {/*
        The iframe must keep a layout box while measuring — `display: none`
        would leave its document without one and `scrollHeight` would read 0.
      */}
      <iframe
        ref={frameRef}
        title={t.frameTitle}
        // allow-modals is what lets the print dialog open from inside the frame.
        sandbox="allow-same-origin allow-modals"
        style={{
          width: geometry.paperWidthPx,
          minHeight: geometry.paperHeightPx,
          border: 'none',
          colorScheme: 'light',
          opacity: isRendering ? 0 : 1,
        }}
      />

      {isRendering ? (
        <div className="absolute inset-x-0 top-16 flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-gray-900" />
          <span className="ml-3 text-sm text-gray-500">{t.rendering}</span>
        </div>
      ) : (
        <div className="text-sm text-[var(--ui-text-muted)]">
          {format(rendered.pageCount > 1 ? t.pageCountMany : t.pageCountOne, {
            count: String(rendered.pageCount),
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Chrome for the sheets themselves — only ever applied inside the preview
 * iframe, and the CSS the browser prints from.
 *
 * On screen the sheets are stacked with a gap and a drop shadow; in print each
 * one fills exactly one physical page. `@page { margin: 0 }` puts the sheet in
 * charge of its own margins, which are already baked into `.print-page-content`,
 * so the printed page lands on the same geometry as the preview.
 */
function buildPagedCss(geometry: ReturnType<typeof getPrintGeometry>, background: string): string {
  return `
@page {
  size: ${geometry.paperWidthMm}mm ${geometry.paperHeightMm}mm;
  margin: 0;
}
.print-page {
  position: relative;
  width: ${geometry.paperWidthPx}px;
  height: ${geometry.paperHeightPx}px;
  margin: 0 auto ${PAGE_GAP_PX}px;
  overflow: hidden;
  background-color: ${background};
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
.print-page:last-child { margin-bottom: 0; }
.print-page-content {
  position: absolute;
  top: ${mmToPx(geometry.contentTopMm)}px;
  left: ${mmToPx(geometry.marginLeftMm)}px;
  width: ${geometry.contentWidthPx}px;
  height: ${geometry.pageContentHeightPx}px;
  overflow: hidden;
}
/* One window onto the measured document: the page's own slice, or the
   header row of a table continued from the previous page. */
.print-slice {
  position: relative;
  overflow: hidden;
}
/* A picture taller than a page would be cut across sheets: fit it on one. */
.${PRINT_ROOT_CLASS} img,
.${PRINT_ROOT_CLASS} .mermaid-diagram svg {
  max-height: ${Math.floor(geometry.pageContentHeightPx) - 1}px;
  object-fit: contain;
}
.print-hf {
  position: absolute;
  height: ${mmToPx(HEADER_FOOTER_LINE_HEIGHT_MM)}px;
  line-height: ${mmToPx(HEADER_FOOTER_LINE_HEIGHT_MM)}px;
  font-size: ${(HEADER_FOOTER_FONT_SIZE_PT * 96) / 72}px;
  white-space: nowrap;
}
.print-hf-left { left: ${mmToPx(geometry.marginLeftMm)}px; }
.print-hf-right { right: ${mmToPx(geometry.marginRightMm)}px; }
.print-hf-center { left: 50%; transform: translateX(-50%); }

/* Last, so these win over the screen rules above at equal specificity. */
@media print {
  html, body { background: #fff; }
  .print-page {
    /* Sized in mm so a fractional pixel can't spill a blank page. */
    width: ${geometry.paperWidthMm}mm;
    height: ${geometry.paperHeightMm}mm;
    margin: 0;
    box-shadow: none;
    break-after: page;
    page-break-after: always;
    /* Without this the theme background is dropped unless the user ticks
       "Background graphics" in the print dialog. */
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .print-page:last-child {
    margin-bottom: 0;
    break-after: auto;
    page-break-after: auto;
  }
}
`;
}

interface RenderPagesContext {
  geometry: ReturnType<typeof getPrintGeometry>;
  settings: PrintSettings;
  docTitle: string;
  headerFooterColor: string;
}

/**
 * Turn the measured document into sheets.
 *
 * Each sheet shows the slice of the measured root between its break and the
 * next one, through a window onto a shifted copy. The window ends at the next
 * break, not at the full page height: a break moved up to keep a row or line
 * whole would otherwise leave that row's top half at the foot of this page as
 * well as whole on the next. A page that continues a table first shows a
 * second window onto that table's header row.
 *
 * A window's copy holds only the top-level blocks that reach into it, so a
 * long document isn't copied whole onto every page. Each id is kept on one
 * copy only, the one on the page where its element starts, so in-document
 * links and footnotes land on that page in the PDF.
 */
function renderPages(
  doc: Document,
  root: HTMLElement,
  breaks: number[],
  headers: RepeatableHeader[],
  rowEdges: RowEdge[],
  ctx: RenderPagesContext
): void {
  const { geometry, settings, docTitle, headerFooterColor } = ctx;
  const date = new Date().toLocaleDateString();
  const rootTop = root.getBoundingClientRect().top;

  // The document's top-level blocks, and where each sits.
  const content = root.querySelector<HTMLElement>('.preview-content');
  const blockEls = content ? Array.from(content.children) : [];
  const blocks: BlockExtent[] = blockEls.map((el) => {
    const rect = el.getBoundingClientRect();
    return { top: rect.top - rootTop, bottom: rect.bottom - rootTop };
  });
  // Blocks can be copied apart only when nothing else sits between them:
  // stray text would join them into one anonymous block.
  const prunable =
    content !== null &&
    Array.from(content.childNodes).every(
      (node) => node.nodeType !== Node.TEXT_NODE || !/\S/.test(node.nodeValue ?? ''),
    );

  // Where each link target starts. Ids inside diagrams stay on every copy:
  // a diagram's own styles and arrowheads refer to them.
  const anchorTops = new Map<string, number>();
  root.querySelectorAll('[id]').forEach((el) => {
    if (el.namespaceURI !== HTML_NS || anchorTops.has(el.id)) return;
    anchorTops.set(el.id, el.getBoundingClientRect().top - rootTop);
  });

  interface Slice {
    pane: HTMLElement;
    offset: number;
    copy: HTMLElement;
    /** Index of the first block copied, when only some are. */
    first: number | null;
    /** The page the window's anchors belong to, or null to drop them all. */
    anchors: { top: number; bottom: number } | null;
  }
  const slices: Slice[] = [];

  const sliceAt = (offset: number, height: number, anchors: Slice['anchors']) => {
    const pane = doc.createElement('div');
    pane.className = 'print-slice';
    pane.style.height = `${height}px`;
    const range = prunable
      ? blocksInRange(blocks, offset - SLICE_OVERDRAW_PX, offset + height + SLICE_OVERDRAW_PX)
      : null;
    let copy: HTMLElement;
    if (content && range) {
      copy = root.cloneNode(false) as HTMLElement;
      const contentCopy = content.cloneNode(false);
      for (let i = range[0]; i <= range[1]; i++) contentCopy.appendChild(blockEls[i].cloneNode(true));
      copy.appendChild(contentCopy);
    } else {
      copy = root.cloneNode(true) as HTMLElement;
    }
    pane.appendChild(copy);
    slices.push({ pane, offset, copy, first: range ? range[0] : null, anchors });
    return pane;
  };

  const pages = doc.createElement('div');

  for (let page = 0; page < breaks.length; page++) {
    const sheet = doc.createElement('div');
    sheet.className = 'print-page';

    const vars = {
      title: docTitle,
      date,
      page: page + 1,
      pages: breaks.length,
    };

    if (settings.header.enabled) {
      appendHeaderFooter(doc, sheet, settings.header, vars, headerFooterColor, {
        top: mmToPx(geometry.marginTopMm + HEADER_BASELINE_OFFSET_MM - HEADER_FOOTER_LINE_HEIGHT_MM / 2),
      });
    }

    const viewport = doc.createElement('div');
    viewport.className = 'print-page-content';

    const pageTop = breaks[page];
    const tableHeader = headerForPage(pageTop, headers);
    if (tableHeader) viewport.appendChild(sliceAt(tableHeader.top, tableHeader.height, null));

    const room = geometry.pageContentHeightPx - (tableHeader?.height ?? 0);
    const next = breaks[page + 1];
    // A page ending between table rows reaches down over the line between
    // them, so the table is closed off at the foot of the page. Any other
    // page stops half a pixel short of the next one, so drawn to the
    // screen's pixels it can't show a sliver of the box that starts there.
    const border = next === undefined ? 0 : closingBorderAt(next, rowEdges);
    const height = next === undefined ? room : Math.min(room, next - pageTop + (border > 0 ? border : -0.5));
    viewport.appendChild(sliceAt(pageTop, height, { top: pageTop, bottom: next ?? Infinity }));
    sheet.appendChild(viewport);

    if (settings.footer.enabled) {
      appendHeaderFooter(doc, sheet, settings.footer, vars, headerFooterColor, {
        top: mmToPx(
          geometry.paperHeightMm -
            geometry.marginBottomMm -
            FOOTER_BASELINE_OFFSET_MM -
            HEADER_FOOTER_LINE_HEIGHT_MM / 2
        ),
      });
    }

    pages.appendChild(sheet);
  }

  doc.body.appendChild(pages);

  // Line each copy up with the document. A copy that starts at a later block
  // sits higher by however far that block was from the top; measure it,
  // reading every copy before moving any so the layout is computed once.
  // Measure from the window, not the copy: a top margin that collapses
  // through an empty first block (a page break marker, an empty anchor)
  // escapes the copy and pushes it down inside the window.
  const wholeShift = (pane: HTMLElement, copy: HTMLElement) =>
    pane.getBoundingClientRect().top - copy.getBoundingClientRect().top;
  const shifts = slices.map(({ pane, copy, first }) => {
    if (first === null) return wholeShift(pane, copy);
    const copyTop = pane.getBoundingClientRect().top;
    const copied = Array.from(copy.querySelector('.preview-content')?.children ?? []);
    const shift = blocks[first].top - (copied[0].getBoundingClientRect().top - copyTop);
    // Every block must sit where it did: if anything moved, copy it all.
    const same = copied.every((el, i) => {
      const rect = el.getBoundingClientRect();
      const block = blocks[first + i];
      return (
        Math.abs(rect.top - copyTop + shift - block.top) < 1 &&
        Math.abs(rect.height - (block.bottom - block.top)) < 1
      );
    });
    return same ? shift : null;
  });

  slices.forEach((slice, i) => {
    let shift = shifts[i];
    if (shift === null) {
      const whole = root.cloneNode(true) as HTMLElement;
      slice.pane.replaceChild(whole, slice.copy);
      slice.copy = whole;
      shift = wholeShift(slice.pane, whole);
    }
    slice.copy.style.transform = `translateY(${shift - slice.offset}px)`;

    slice.copy.querySelectorAll('[id]').forEach((el) => {
      if (el.namespaceURI !== HTML_NS) return;
      const top = anchorTops.get(el.id);
      if (!slice.anchors || top === undefined || !anchorOnPage(top, slice.anchors.top, slice.anchors.bottom)) {
        el.removeAttribute('id');
      }
    });
  });

  // Hide the measured root rather than removing it — the copies were taken
  // from it, and keeping it makes the measurement re-runnable. Its ids go:
  // even hidden they would come first, and links and diagram arrowheads
  // would point into it and land on nothing.
  root.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  root.style.display = 'none';
}

const HTML_NS = 'http://www.w3.org/1999/xhtml';

function appendHeaderFooter(
  doc: Document,
  sheet: HTMLElement,
  config: HeaderFooterConfig,
  vars: { title: string; date: string; page: number; pages: number },
  color: string,
  position: { top: number }
): void {
  (['left', 'center', 'right'] as const).forEach((align) => {
    const template = config[align];
    if (!template) return;

    const text = resolveTemplate(template, vars);
    if (!text) return;

    const el = doc.createElement('div');
    el.className = `print-hf print-hf-${align}`;
    el.style.cssText = `top: ${position.top}px; color: ${color};`;
    el.textContent = text;
    sheet.appendChild(el);
  });
}
