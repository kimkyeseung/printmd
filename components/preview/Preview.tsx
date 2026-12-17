'use client';

import { memo, useMemo, useDeferredValue, useRef, useEffect, useLayoutEffect, useCallback, useState } from 'react';
import { parseMarkdown } from '@/lib/markdown/parser';
import { sanitizeHtml } from '@/lib/markdown/sanitizer';
import { ELEMENT_SELECTORS, ELEMENT_BOX_SELECTORS } from '@/lib/themes';
import { ContentStyles } from './ContentStyles';
import { PreviewWidthRuler } from './PreviewWidthRuler';
import { toast } from 'sonner';
import { useStyleStore, useUIStore, useTabsStore, useDocumentsStore, openDocumentTab } from '@/stores';
import type { GlobalStyles, EditableElement } from '@/types/style';
import { SPACING_DEFAULTS } from '@/lib/styles/spacingDefaults';
import { CodeBlockToolbar } from './CodeBlockToolbar';
import { PreviewOutline } from './PreviewOutline';
import { format, useAppStrings } from '@/lib/i18n/appStrings';
import { linkedDocumentName, parseDocumentLink, resolveDocumentLink } from '@/lib/documents/documentLinks';
import { slugify } from '@/lib/markdown/extensions';
import { readFenceLanguage, readFenceWrap, setFenceLanguage, setFenceWrap } from '@/lib/markdown/codeLanguages';
import { fitWideCode } from '@/lib/print/printDocument';
import type { CodeThemeId } from '@/lib/markdown/codeThemes';
import { resolveStyleTarget, type StyleTarget } from '@/lib/preview/styleTarget';
import { InspectOverlay, measureInspectGeometry, type InspectGeometry } from './InspectOverlay';
import { useClientDictionary } from '@/hooks/useClientLocale';
import { useLocalImageHtml } from '@/hooks/useLocalImages';
import { useMermaidHtml } from '@/hooks/useMermaid';
import { canRevealInEditor, hasPendingReveal, onRevealRequest, revealInEditor, takeReveal, type SourceSpot } from '@/lib/editor/editorBridge';
import { countOccurrences, findCodeSpot, findSourceSpot } from '@/lib/editor/sourceSpot';

/** How long a block found from the find panel stays highlighted (styles/editor.css). */
const SEARCH_FLASH_MS = 1200;

/** Room left above a heading a link scrolls to. */
const HEADING_JUMP_GAP = 16;

/**
 * The innermost rendered block made from source `line`: the one with the
 * latest start among those whose [data-line, data-line-end) holds it, else
 * the last block starting before it.
 */
function blockForLine(article: HTMLElement, line: number): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestStart = -1;
  let fallback: HTMLElement | null = null;
  let fallbackStart = -1;
  for (const el of article.querySelectorAll<HTMLElement>('[data-line]')) {
    const start = Number(el.getAttribute('data-line'));
    if (!Number.isFinite(start) || start > line) continue;
    const end = Number(el.getAttribute('data-line-end') ?? start + 1);
    if (line < end && start >= bestStart) {
      best = el;
      bestStart = start;
    }
    if (start >= fallbackStart) {
      fallback = el;
      fallbackStart = start;
    }
  }
  return best ?? fallback;
}

/** The code block under the pointer, positioned in the container's coordinates. */
interface HoveredCode {
  line: number;
  top: number;
  right: number;
}

/** Inset of the toolbar from the code block's top-right corner. */
const CODE_TOOLBAR_INSET = 6;
/** Grace period for moving the pointer from a code block onto its toolbar. */
const CODE_TOOLBAR_HIDE_DELAY = 150;

interface PreviewProps {
  markdown: string;
  styles: GlobalStyles;
  /** Shows a kept version: no inline editing, checkbox toggling, code toolbar or width ruler. */
  readOnly?: boolean;
}

interface EditingState {
  startLine: number;
  endLine: number;
  originalMarkdown: string;
  isSingleLine: boolean;
  position: { top: number; left: number; width: number; minHeight: number };
}

const INLINE_EDITOR_STYLE: React.CSSProperties = {
  position: 'absolute',
  zIndex: 50,
  fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
  fontSize: '14px',
  lineHeight: '1.5',
  padding: '4px 8px',
  border: '2px solid #3b82f6',
  borderRadius: '4px',
  backgroundColor: '#fff',
  color: '#1e293b',
  outline: 'none',
  resize: 'vertical',
  boxSizing: 'border-box',
};

function generateSpacingHighlightCss(
  highlight: { element: string; type: 'margin' | 'padding'; side: 'top' | 'bottom' | 'left' | 'right' },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  elementStyles: Record<string, any>,
  globalPadding: { top: number; right: number; bottom: number; left: number },
): string {
  const selector =
    ELEMENT_BOX_SELECTORS[highlight.element as EditableElement]?.box ??
    ELEMENT_SELECTORS[highlight.element as keyof typeof ELEMENT_SELECTORS];
  if (!selector) return '';

  const isMargin = highlight.type === 'margin';
  const { side } = highlight;
  const propKey = `${highlight.type}${side.charAt(0).toUpperCase() + side.slice(1)}`;
  const defaults = SPACING_DEFAULTS[highlight.element as EditableElement] || {};

  // Get the value (explicit -> default)
  let value = 0;
  if (highlight.element === 'page') {
    value = globalPadding[side] || 0;
  } else {
    const style = elementStyles[highlight.element] || {};
    value = style[propKey] ?? defaults[propKey] ?? 0;
  }

  const color = isMargin ? 'rgba(255, 152, 0, 0.3)' : 'rgba(76, 175, 80, 0.3)';
  const outlineColor = isMargin ? 'rgba(255, 152, 0, 0.6)' : 'rgba(76, 175, 80, 0.6)';

  let boxShadow = '';
  if (value > 0) {
    if (!isMargin) {
      // Padding: inset box-shadow
      switch (side) {
        case 'top': boxShadow = `inset 0 ${value}px 0 0 ${color}`; break;
        case 'bottom': boxShadow = `inset 0 -${value}px 0 0 ${color}`; break;
        case 'left': boxShadow = `inset ${value}px 0 0 0 ${color}`; break;
        case 'right': boxShadow = `inset -${value}px 0 0 0 ${color}`; break;
      }
    } else {
      // Margin: outer box-shadow
      switch (side) {
        case 'top': boxShadow = `0 -${value}px 0 0 ${color}`; break;
        case 'bottom': boxShadow = `0 ${value}px 0 0 ${color}`; break;
        case 'left': boxShadow = `-${value}px 0 0 0 ${color}`; break;
        case 'right': boxShadow = `${value}px 0 0 0 ${color}`; break;
      }
    }
  }

  return `${selector} {
    outline: 1px dashed ${outlineColor} !important;
    outline-offset: -1px !important;
    ${boxShadow ? `box-shadow: ${boxShadow} !important;` : ''}
  }`;
}

function InlineEditor({
  editing,
  onConfirm,
  onCancel,
}: {
  editing: EditingState;
  onConfirm: (newText: string) => void;
  onCancel: () => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.focus();
    ta.select();
  }, []);

  const style: React.CSSProperties = {
    ...INLINE_EDITOR_STYLE,
    top: editing.position.top,
    left: editing.position.left,
    width: editing.position.width,
    minHeight: editing.position.minHeight,
  };

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancelledRef.current = true;
        onCancel();
      } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || (editing.isSingleLine && !e.shiftKey))) {
        e.preventDefault();
        onConfirm(e.currentTarget.value);
      }
    },
    [onCancel, onConfirm, editing.isSingleLine],
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLTextAreaElement>) => {
      if (cancelledRef.current) return;
      onConfirm(e.currentTarget.value);
    },
    [onConfirm],
  );

  return (
    <textarea
      ref={textareaRef}
      defaultValue={editing.originalMarkdown}
      style={style}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      rows={editing.originalMarkdown.split('\n').length}
    />
  );
}

/** Single-line block tags where Enter confirms the edit */
const SINGLE_LINE_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HR']);

/**
 * Where a double-click in `block` (source lines [startLine, endLine)) points
 * in the source. The double-click has just selected the word under the
 * pointer; its position in the block's text says which occurrence it was.
 */
function locateDoubleClick(
  block: HTMLElement,
  source: string,
  startLine: number,
  endLine: number,
): SourceSpot {
  const selection = block.ownerDocument.getSelection();
  const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
  if (!range || !block.contains(range.startContainer)) {
    return findSourceSpot(source, { startLine, endLine }, '', 0);
  }

  // On Windows a double-click selects the word with its trailing space.
  const word = range.toString().trim();
  const lead = range.toString().search(/\S|$/);
  const upTo = block.ownerDocument.createRange();
  upTo.setStart(block, 0);
  upTo.setEnd(range.startContainer, range.startOffset);
  const before = upTo.toString() + range.toString().slice(0, lead);

  // A code block's rendered lines are its source lines.
  if (block.tagName === 'PRE') {
    const lineStart = before.lastIndexOf('\n') + 1;
    const codeLine = countOccurrences(before, '\n');
    return findCodeSpot(source, startLine, codeLine, word, countOccurrences(before.slice(lineStart), word));
  }
  return findSourceSpot(source, { startLine, endLine }, word, countOccurrences(before, word));
}

export const Preview = memo(function Preview({ markdown, styles, readOnly = false }: PreviewProps) {
  const deferredMarkdown = useDeferredValue(markdown);
  const elementStyles = useStyleStore((state) => state.elementStyles);
  const spacingHighlight = useUIStore((state) => state.spacingHighlight);
  const isOutlineOpen = useUIStore((state) => state.isOutlineOpen);
  const isStylePanelOpen = useUIStore((state) => state.isStylePanelOpen);
  const stylePanelStrings = useClientDictionary().stylePanel;
  const appStrings = useAppStrings();
  const t = appStrings.previewPanel;
  const toastText = appStrings.toast;
  const updateTabContent = useTabsStore((state) => state.updateTabContent);
  const getActiveTab = useTabsStore((state) => state.getActiveTab);
  const articleRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<EditingState | null>(null);
  const updateGlobalStyles = useStyleStore((state) => state.updateGlobalStyles);
  // Held locally mid-drag so a whole drag is one undo step and one save.
  const [draggedWidth, setDraggedWidth] = useState<number | null>(null);
  const contentWidth = draggedWidth ?? styles.maxWidth;

  const handleWidthCommit = useCallback(
    (maxWidth: number) => {
      setDraggedWidth(null);
      updateGlobalStyles({ maxWidth });
    },
    [updateGlobalStyles],
  );
  const handleWidthCancel = useCallback(() => setDraggedWidth(null), []);

  const highlightCss = useMemo(() => {
    if (!spacingHighlight) return '';
    return generateSpacingHighlightCss(spacingHighlight, elementStyles, styles.padding);
  }, [spacingHighlight, elementStyles, styles.padding]);

  const html = useMemo(() => {
    const parsed = parseMarkdown(deferredMarkdown);
    return sanitizeHtml(parsed);
  }, [deferredMarkdown]);

  // Reset editing state when html changes (React 19 pattern: reset during render)
  const [prevHtml, setPrevHtml] = useState(html);
  if (html !== prevHtml) {
    setPrevHtml(html);
    setEditing(null);
  }

  // With images stored in this browser and Mermaid diagrams filled in once ready.
  const displayHtml = useMermaidHtml(useLocalImageHtml(html));

  // The text the article shows, and the timer of a find result's highlight.
  const shownMarkdownRef = useRef('');
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Update article innerHTML when html changes, then shrink code blocks wider
  // than the preview to fit, as they will be on paper.
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    article.innerHTML = displayHtml;
    fitWideCode(article);
    shownMarkdownRef.current = deferredMarkdown;
    takePendingReveal();
    takePendingJump();
  }, [displayHtml]); // eslint-disable-line react-hooks/exhaustive-deps -- deferredMarkdown changes with displayHtml; takePendingReveal and takePendingJump read refs only

  // Where to go in the document a link opened, once it is on screen: a
  // heading's id, or '' for the top.
  const pendingJumpRef = useRef<{ markdown: string; heading: string } | null>(null);

  function jumpTo(heading: string) {
    const article = articleRef.current;
    const container = containerRef.current;
    if (!article || !container) return;
    const target = heading
      ? (article.querySelector<HTMLElement>(`#${CSS.escape(heading)}`) ??
        article.querySelector<HTMLElement>(`#${CSS.escape(slugify(heading))}`))
      : null;
    const top = target
      ? target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - HEADING_JUMP_GAP
      : 0;
    container.scrollTo({ top: Math.max(0, top) });
  }

  function takePendingJump() {
    const pending = pendingJumpRef.current;
    if (!pending || pending.markdown !== shownMarkdownRef.current) return;
    pendingJumpRef.current = null;
    jumpTo(pending.heading);
  }

  // A link to another saved document, such as [Style](<Styling.md#colors>),
  // opens that document in a tab instead of leaving printmd. Returns false
  // for links that aren't to a document, which open as usual.
  const followDocumentLink = useCallback((href: string) => {
    const link = parseDocumentLink(href);
    if (!link) return false;
    const { documents, folders, getDocument } = useDocumentsStore.getState();
    const fromDocumentId = getActiveTab()?.documentId;
    const fromFolderId = (fromDocumentId && getDocument(fromDocumentId)?.folderId) || 'root';
    const target = resolveDocumentLink(href, fromFolderId, { documents, folders });
    if (!target) {
      toast.error(format(toastText.linkedDocumentNotFound, { name: linkedDocumentName(link) }));
      return true;
    }
    openDocumentTab(target.document);
    const markdown = getActiveTab()?.content ?? '';
    if (markdown === shownMarkdownRef.current) jumpTo(target.hash);
    else pendingJumpRef.current = { markdown, heading: target.hash };
    return true;
  }, [getActiveTab, toastText]);

  // A find result in this text, when no editor is on screen to show it:
  // scroll its block to the middle and flash it.
  function takePendingReveal() {
    if (readOnly || canRevealInEditor() || !hasPendingReveal()) return;
    const article = articleRef.current;
    const container = containerRef.current;
    if (!article || !container) return;
    const pending = takeReveal(shownMarkdownRef.current);
    if (!pending) return;
    const block = blockForLine(article, pending.spot.line);
    if (!block) return;
    const top =
      block.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop -
      Math.max(0, (container.clientHeight - block.offsetHeight) / 2);
    container.scrollTo({ top: Math.max(0, top) });
    article.querySelector('.search-flash')?.classList.remove('search-flash');
    block.classList.add('search-flash');
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => block.classList.remove('search-flash'), SEARCH_FLASH_MS);
  }
  useEffect(() => {
    const unsubscribe = onRevealRequest(() => takePendingReveal());
    return () => {
      unsubscribe();
      clearTimeout(flashTimerRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- takePendingReveal reads refs only

  // Fit them again when the text styles change how wide the code is…
  useLayoutEffect(() => {
    if (articleRef.current) fitWideCode(articleRef.current);
  }, [styles, elementStyles]);

  // …or the preview's width, how wide it may be, or a font finishes loading.
  useEffect(() => {
    const article = articleRef.current;
    if (!article || typeof ResizeObserver === 'undefined') return;
    let width = article.clientWidth;
    const refit = () => fitWideCode(article);
    const observer = new ResizeObserver(() => {
      if (article.clientWidth === width) return;
      width = article.clientWidth;
      refit();
    });
    observer.observe(article);
    const fonts = article.ownerDocument.fonts;
    fonts?.addEventListener?.('loadingdone', refit);
    return () => {
      observer.disconnect();
      fonts?.removeEventListener?.('loadingdone', refit);
    };
  }, []);

  // Handle checkbox click toggle
  const handleCheckboxClick = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.tagName !== 'INPUT' || target.getAttribute('type') !== 'checkbox') return;

    e.preventDefault();
    const lineStr = target.getAttribute('data-line');
    if (lineStr === null) return;
    const lineNum = parseInt(lineStr, 10);
    if (isNaN(lineNum)) return;

    const activeTab = getActiveTab();
    if (!activeTab) return;
    const lines = activeTab.content.split('\n');
    if (lineNum < 0 || lineNum >= lines.length) return;

    const line = lines[lineNum];
    // Match `[ ]` / `[x]` / `[X]` with flexible leading (list marker or none)
    // and optional whitespace. This covers:
    //   - [ ] task         (list)
    //   * [ ] task         (list)
    //   [ ] task           (standalone paragraph)
    //   text [x] middle    (inline within text)
    const uncheckedMatch = line.match(/\[ \]/);
    const checkedMatch = line.match(/\[[xX]\]/);
    if (uncheckedMatch) {
      lines[lineNum] = line.replace('[ ]', '[x]');
    } else if (checkedMatch) {
      lines[lineNum] = line.replace(/\[[xX]\]/, '[ ]');
    } else {
      return;
    }

    updateTabContent(activeTab.id, lines.join('\n'));
  }, [getActiveTab, updateTabContent]);

  // While the style panel is open, a click picks the clicked element for
  // editing there, like a browser inspector. Checkboxes still toggle and links
  // still open; this only adds the selection.
  const handleInspectClick = useCallback((e: MouseEvent) => {
    const ui = useUIStore.getState();
    const article = articleRef.current;
    if (!ui.isStylePanelOpen || !article) return;
    const target = resolveStyleTarget(e.target as Element, article);
    ui.selectStyleElement(target.element, target.alertKind ?? null);
  }, []);

  // --- Inspector hover highlight (style panel open) -------------------------
  const inspectedRef = useRef<StyleTarget | null>(null);
  const [inspectGeometry, setInspectGeometry] = useState<InspectGeometry | null>(null);

  const labelFor = useCallback((target: StyleTarget) => {
    const labels = stylePanelStrings.elements as Record<string, string>;
    const kind = target.alertKind ? labels[`alert${target.alertKind[0].toUpperCase()}${target.alertKind.slice(1)}`] : null;
    return kind ?? labels[target.element] ?? target.element;
  }, [stylePanelStrings]);

  const measureInspected = useCallback(() => {
    const target = inspectedRef.current;
    const container = containerRef.current;
    if (!target || !container || !target.node.isConnected) {
      inspectedRef.current = null;
      setInspectGeometry(null);
      return;
    }
    const next = measureInspectGeometry(target.node, container, labelFor(target));
    // Re-measured on every move (layout may have changed under a still
    // pointer, e.g. the window resized); only re-render when the box moved.
    setInspectGeometry((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, [labelFor]);

  const handleInspectPointerMove = useCallback((e: React.PointerEvent) => {
    const article = articleRef.current;
    if (!isStylePanelOpen || !article) return;
    const el = e.target as Element;
    // Only the document itself is inspectable, not the toolbars over it.
    const target = article.contains(el) ? resolveStyleTarget(el, article) : null;
    inspectedRef.current = target;
    measureInspected();
  }, [isStylePanelOpen, measureInspected]);

  const clearInspect = useCallback(() => {
    inspectedRef.current = null;
    setInspectGeometry(null);
  }, []);

  // Closing the panel or re-rendering the document drops the highlight.
  useEffect(() => {
    if (!isStylePanelOpen) clearInspect();
  }, [isStylePanelOpen, clearInspect]);
  useEffect(() => {
    if (inspectedRef.current) measureInspected();
  }, [html, measureInspected]);

  // Double-click: with the editor on screen, jump to the source there (as
  // Overleaf does from its PDF); without it, edit the block in place.
  const handleDblClick = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT') return;

    const block = (target.closest('[data-line]') as HTMLElement) || null;
    if (!block) return;

    const startStr = block.getAttribute('data-line');
    const endStr = block.getAttribute('data-line-end');
    if (startStr === null || endStr === null) return;

    const startLine = parseInt(startStr, 10);
    const endLine = parseInt(endStr, 10);
    if (isNaN(startLine) || isNaN(endLine)) return;

    const activeTab = getActiveTab();
    if (!activeTab) return;

    if (canRevealInEditor()) {
      revealInEditor(locateDoubleClick(block, activeTab.content, startLine, endLine));
      return;
    }

    // Compute position relative to container (ref access in event handler is safe)
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const elRect = block.getBoundingClientRect();

    const lines = activeTab.content.split('\n');
    const sliced = lines.slice(startLine, endLine);
    const originalMarkdown = sliced.join('\n');

    setEditing({
      startLine,
      endLine,
      originalMarkdown,
      isSingleLine: SINGLE_LINE_TAGS.has(block.tagName),
      position: {
        top: elRect.top - containerRect.top + container.scrollTop,
        left: elRect.left - containerRect.left + container.scrollLeft,
        width: elRect.width,
        minHeight: elRect.height,
      },
    });
  }, [getActiveTab]);

  // Confirm edit: splice new lines into source
  const handleConfirm = useCallback(
    (newText: string) => {
      if (!editing) return;
      const trimmed = newText.replace(/\n$/, '');
      if (trimmed !== editing.originalMarkdown) {
        const activeTab = getActiveTab();
        if (!activeTab) return;
        const lines = activeTab.content.split('\n');
        const newLines = trimmed.split('\n');
        lines.splice(editing.startLine, editing.endLine - editing.startLine, ...newLines);
        updateTabContent(activeTab.id, lines.join('\n'));
      }
      setEditing(null);
    },
    [editing, getActiveTab, updateTabContent],
  );

  const handleCancel = useCallback(() => {
    setEditing(null);
  }, []);

  // --- Code block hover toolbar -------------------------------------------
  const [hoveredCode, setHoveredCode] = useState<HoveredCode | null>(null);
  const codeToolbarFocused = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHideCodeToolbar = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  }, []);

  const scheduleHideCodeToolbar = useCallback(() => {
    if (hideTimer.current) return;
    hideTimer.current = setTimeout(() => {
      hideTimer.current = null;
      if (!codeToolbarFocused.current) setHoveredCode(null);
    }, CODE_TOOLBAR_HIDE_DELAY);
  }, []);

  useEffect(() => cancelHideCodeToolbar, [cancelHideCodeToolbar]);

  // Hover is decided by pointer position, not enter/leave events. The toolbar
  // sits on top of the block, so enter/leave saw "left the block" whenever
  // the pointer reached the toolbar; if the toolbar then hid, the block was
  // under the pointer again and it reappeared, over and over. Checking whether
  // the pointer is inside the block's box (which contains the toolbar) has no
  // such ordering to get wrong.
  const handleCodePointerMove = useCallback((e: React.PointerEvent) => {
    const article = articleRef.current;
    const container = containerRef.current;
    if (!article || !container) return;

    const inside = (el: Element | null) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };

    let pre: Element | null = null;
    if (hoveredCode) {
      const current = article.querySelector(`pre[data-line="${hoveredCode.line}"]`);
      if (inside(current)) pre = current;
    }
    pre ??= (e.target as HTMLElement).closest?.('pre[data-line]') ?? null;
    if (!pre || !article.contains(pre)) {
      scheduleHideCodeToolbar();
      return;
    }

    cancelHideCodeToolbar();
    const line = parseInt(pre.getAttribute('data-line') ?? '', 10);
    if (isNaN(line)) return;
    const c = container.getBoundingClientRect();
    const r = pre.getBoundingClientRect();
    const next = {
      line,
      top: r.top - c.top + container.scrollTop + CODE_TOOLBAR_INSET,
      right: r.right - c.left + container.scrollLeft - CODE_TOOLBAR_INSET,
    };
    setHoveredCode((prev) =>
      prev && prev.line === next.line && prev.top === next.top && prev.right === next.right ? prev : next,
    );
  }, [hoveredCode, cancelHideCodeToolbar, scheduleHideCodeToolbar]);

  // The hovered block's fence line: its language and whether it wraps.
  const hoveredFence = useMemo(() => {
    if (!hoveredCode) return null;
    const line = getActiveTab()?.content.split('\n')[hoveredCode.line];
    return line === undefined ? null : { language: readFenceLanguage(line), wrap: readFenceWrap(line) };
    // `markdown` is listed so the label follows edits to the fence line.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoveredCode, getActiveTab, markdown]);

  /** Rewrite the hovered block's fence line, if it has one. */
  const editHoveredFence = useCallback((edit: (line: string) => string) => {
    if (!hoveredCode) return;
    const activeTab = getActiveTab();
    if (!activeTab) return;
    const lines = activeTab.content.split('\n');
    const line = lines[hoveredCode.line];
    if (line === undefined || readFenceLanguage(line) === null) return;
    lines[hoveredCode.line] = edit(line);
    updateTabContent(activeTab.id, lines.join('\n'));
  }, [hoveredCode, getActiveTab, updateTabContent]);

  const handleCodeLanguageChange = useCallback(
    (lang: string) => editHoveredFence((line) => setFenceLanguage(line, lang)),
    [editHoveredFence],
  );

  const handleCodeWrapChange = useCallback(
    (wrap: boolean) => editHoveredFence((line) => setFenceWrap(line, wrap)),
    [editHoveredFence],
  );

  const handleCodeThemeChange = useCallback(
    (codeTheme: CodeThemeId) => updateGlobalStyles({ codeTheme }),
    [updateGlobalStyles],
  );

  const handleCodeCopy = useCallback(async () => {
    if (!hoveredCode) return;
    const pre = articleRef.current?.querySelector(`pre[data-line="${hoveredCode.line}"]`);
    const code = pre?.querySelector('code') ?? pre;
    await navigator.clipboard.writeText(code?.textContent ?? '');
  }, [hoveredCode]);

  const handleCodeToolbarFocus = useCallback((focused: boolean) => {
    codeToolbarFocused.current = focused;
    if (!focused) scheduleHideCodeToolbar();
  }, [scheduleHideCodeToolbar]);

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    if (readOnly) {
      // A kept version can't change: checkboxes don't even tick on screen.
      const keepCheckboxes = (e: MouseEvent) => {
        const target = e.target as HTMLElement;
        if (target.tagName === 'INPUT' && target.getAttribute('type') === 'checkbox') e.preventDefault();
      };
      article.addEventListener('click', keepCheckboxes);
      return () => article.removeEventListener('click', keepCheckboxes);
    }
    article.addEventListener('click', handleCheckboxClick);
    article.addEventListener('click', handleInspectClick);
    article.addEventListener('dblclick', handleDblClick);
    return () => {
      article.removeEventListener('click', handleCheckboxClick);
      article.removeEventListener('click', handleInspectClick);
      article.removeEventListener('dblclick', handleDblClick);
    };
  }, [readOnly, handleCheckboxClick, handleInspectClick, handleDblClick]);

  // Links are followed in kept versions too: they change nothing.
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    const handleLinkClick = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const anchor = (e.target as Element | null)?.closest?.('a[href]');
      if (!anchor || !article.contains(anchor)) return;
      if (followDocumentLink(anchor.getAttribute('href') ?? '')) e.preventDefault();
    };
    article.addEventListener('click', handleLinkClick);
    return () => article.removeEventListener('click', handleLinkClick);
  }, [followDocumentLink]);

  // The article's HTML was just rewritten (this runs after the innerHTML
  // effect above): re-anchor the toolbar to the block on the same source line,
  // e.g. after changing its language, or drop it if that block is gone.
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    setHoveredCode((prev) => {
      if (!prev) return prev;
      const pre = article.querySelector(`pre[data-line="${prev.line}"]`);
      const container = containerRef.current;
      if (!pre || !container) return null;
      const c = container.getBoundingClientRect();
      const r = pre.getBoundingClientRect();
      const top = r.top - c.top + container.scrollTop + CODE_TOOLBAR_INSET;
      const right = r.right - c.left + container.scrollLeft - CODE_TOOLBAR_INSET;
      return top === prev.top && right === prev.right ? prev : { line: prev.line, top, right };
    });
  }, [html]);

  const cssVariables = useMemo(() => ({
    '--preview-font-size': `${styles.fontSize}px`,
    '--preview-font-family': styles.fontFamily,
    '--preview-text-color': styles.textColor,
    '--preview-bg-color': styles.backgroundColor,
    '--preview-line-height': styles.lineHeight,
    '--preview-link-color': styles.linkColor,
    '--preview-code-bg': styles.codeBackground,
    '--preview-max-width': `${styles.maxWidth}px`,
    '--preview-padding-top': `${styles.padding.top}px`,
    '--preview-padding-right': `${styles.padding.right}px`,
    '--preview-padding-bottom': `${styles.padding.bottom}px`,
    '--preview-padding-left': `${styles.padding.left}px`,
  } as React.CSSProperties), [styles.fontSize, styles.fontFamily, styles.textColor, styles.backgroundColor, styles.lineHeight, styles.linkColor, styles.codeBackground, styles.maxWidth, styles.padding.top, styles.padding.right, styles.padding.bottom, styles.padding.left]);

  return (
    <div className="relative flex h-full">
    <div
      ref={containerRef}
      className="preview-container h-full min-w-0 flex-1 overflow-auto"
      onPointerMove={readOnly ? undefined : (e) => {
        handleCodePointerMove(e);
        handleInspectPointerMove(e);
      }}
      onPointerLeave={() => {
        scheduleHideCodeToolbar();
        clearInspect();
      }}
      onScroll={inspectGeometry ? measureInspected : undefined}
      style={{
        position: 'relative',
        backgroundColor: styles.backgroundColor,
        ...cssVariables,
      }}
    >
      <ContentStyles styles={styles} />
      {highlightCss ? (
        <style dangerouslySetInnerHTML={{ __html: highlightCss }} />
      ) : null}
      {!readOnly && (
        <PreviewWidthRuler
          width={contentWidth}
          onDrag={setDraggedWidth}
          onCommit={handleWidthCommit}
          onCancel={handleWidthCancel}
        />
      )}
      <article
        ref={articleRef}
        className="preview-content"
        style={{
          maxWidth: contentWidth,
          margin: '0 auto',
          padding: `${styles.padding.top}px ${styles.padding.right}px ${styles.padding.bottom}px ${styles.padding.left}px`,
          fontFamily: styles.fontFamily,
          fontSize: styles.fontSize,
          lineHeight: styles.lineHeight,
          color: styles.textColor,
        }}
      />
      {hoveredCode && !editing && draggedWidth === null && (
        <CodeBlockToolbar
          top={hoveredCode.top}
          right={hoveredCode.right}
          language={hoveredFence?.language ?? null}
          wrap={hoveredFence?.wrap ?? null}
          codeTheme={styles.codeTheme ?? 'auto'}
          onLanguageChange={handleCodeLanguageChange}
          onWrapChange={handleCodeWrapChange}
          onThemeChange={handleCodeThemeChange}
          onCopy={handleCodeCopy}
          onFocusChange={handleCodeToolbarFocus}
        />
      )}
      {inspectGeometry && !editing && draggedWidth === null && (
        <InspectOverlay geometry={inspectGeometry} />
      )}
      {editing && (
        <InlineEditor
          editing={editing}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </div>
      {isOutlineOpen && (
        // Floats over the preview; positioned against this wrapper.
        <PreviewOutline html={html} t={t} containerRef={containerRef} articleRef={articleRef} />
      )}
    </div>
  );
});

export default Preview;
