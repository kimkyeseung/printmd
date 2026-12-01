import type { EditableElement } from '@/types/style';
import { ALERT_TYPES, type AlertType } from '@/lib/markdown/alertTypes';

/** What a node in the rendered preview is edited as in the style panel. */
export interface StyleTarget {
  element: EditableElement;
  /** The node whose box represents that element (the <pre> of a code block, the list of a list item, …). */
  node: HTMLElement;
  /** For alerts, the kind, so the panel can open its colours. */
  alertKind?: AlertType;
}

const HEADINGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

/** Text containers that own the paragraphs inside them, as the user sees it. */
const PARAGRAPH_OWNERS = 'li, blockquote, .markdown-alert, td, th';

/**
 * The style-panel element for `start`, a node inside `root` (the rendered
 * `.preview-content`), found like a browser inspector: the innermost element
 * the panel can edit. Inline wrappers it can't (links, emphasis) are skipped,
 * and a paragraph inside a list item, quote, alert or table cell counts as
 * that container, which is what the user is looking at. Anything else
 * (the page's padding, an unstyled wrapper) is the page.
 */
export function resolveStyleTarget(start: Element | null, root: HTMLElement): StyleTarget {
  for (let el = start; el && el !== root && root.contains(el); el = el.parentElement) {
    const node = el as HTMLElement;
    const tag = node.tagName;

    if (tag === 'IMG') return { element: 'image', node };
    if (tag === 'PRE') return { element: 'code', node };
    if (tag === 'CODE') {
      const pre = node.closest('pre');
      return pre && root.contains(pre) ? { element: 'code', node: pre } : { element: 'inlineCode', node };
    }
    if (HEADINGS.has(tag)) return { element: tag.toLowerCase() as EditableElement, node };
    if (tag === 'HR') return { element: 'hr', node };

    if (tag === 'TABLE' || tag === 'TH' || tag === 'TD' || tag === 'TR' || tag === 'THEAD' || tag === 'TBODY') {
      const table = node.closest('table') as HTMLElement | null;
      if (table && root.contains(table)) {
        return { element: table.classList.contains('frontmatter') ? 'frontmatter' : 'table', node: table };
      }
    }

    if (node.classList.contains('markdown-alert')) {
      const alertKind = ALERT_TYPES.find((type) => node.classList.contains(`markdown-alert-${type}`));
      return { element: 'alert', node, alertKind };
    }
    if (tag === 'BLOCKQUOTE') return { element: 'blockquote', node };

    if (tag === 'LI') {
      if (node.classList.contains('task-list-item-checked')) return { element: 'todoChecked', node };
      const list = node.parentElement;
      if (list?.classList.contains('task-list')) return { element: 'todoList', node: list };
      if (list?.tagName === 'OL') return { element: 'orderedList', node: list };
      if (list?.tagName === 'UL') return { element: 'bulletList', node: list };
    }
    if (tag === 'UL' || tag === 'OL') {
      if (node.classList.contains('task-list')) return { element: 'todoList', node };
      return { element: tag === 'OL' ? 'orderedList' : 'bulletList', node };
    }

    if (tag === 'P') {
      const owner = node.parentElement?.closest(PARAGRAPH_OWNERS);
      if (!owner || !root.contains(owner)) return { element: 'paragraph', node };
    }
  }
  return { element: 'page', node: root };
}
