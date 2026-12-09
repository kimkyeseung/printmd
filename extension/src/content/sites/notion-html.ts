/**
 * Notion page → plain semantic HTML.
 *
 * Notion's editor renders every block as nested <div>s: headings, lists and
 * to-dos carry no <h2>/<ul>/<li>, only a `notion-<type>-block` class. Handing
 * that markup to printmd as-is loses all structure, so we rebuild it here as
 * the HTML printmd's converter (turndown + GFM) understands.
 */

const BLOCK = '[data-block-id]';
const LEAF = '[data-content-editable-leaf]';

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => HTML_ESCAPES[c]);

/** `notion-to_do-block` → `to_do`. */
function blockType(block: Element): string {
  for (const cls of block.classList) {
    const match = cls.match(/^notion-(.+)-block$/);
    if (match) return match[1];
  }
  return '';
}

/** The nearest block element strictly above `el`. */
function parentBlock(el: Element): Element | null {
  return el.parentElement?.closest(BLOCK) ?? null;
}

/** Blocks directly under `owner` (a block, or the page content root). */
function childBlocks(owner: Element): Element[] {
  const ownerBlock = owner.matches(BLOCK) ? owner : null;
  return Array.from(owner.querySelectorAll(BLOCK)).filter((block) => {
    const parent = parentBlock(block);
    return parent === ownerBlock || (ownerBlock === null && (parent === null || !owner.contains(parent)));
  });
}

/** The block's own text field (not one of its children's). */
function ownLeaf(block: Element): Element | null {
  for (const leaf of block.querySelectorAll(LEAF)) {
    if (leaf.closest(BLOCK) === block) return leaf;
  }
  return null;
}

/** Inline formatting Notion expresses through inline styles. */
function inlineWrappers(el: HTMLElement): string[] {
  const style = el.getAttribute('style') ?? '';
  const tags: string[] = [];
  if (/font-family:[^;]*mono/i.test(style) || /inline-code/.test(el.className)) return ['code'];
  const weight = style.match(/font-weight:\s*(\d+|bold)/i)?.[1];
  if (weight === 'bold' || Number(weight) >= 600) tags.push('strong');
  if (/font-style:\s*italic/i.test(style)) tags.push('em');
  if (/text-decoration:[^;]*line-through/i.test(style)) tags.push('s');
  return tags;
}

/** A text field's contents as inline HTML (bold, italic, code, links). */
export function inlineHtml(node: Node): string {
  let html = '';
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      html += escapeHtml(child.textContent ?? '');
      continue;
    }
    if (!(child instanceof HTMLElement)) continue;
    // Inline equations: keep KaTeX, whose annotation printmd turns back into $…$.
    const katex = child.matches('.katex') ? child : child.querySelector(':scope > .katex');
    if (katex) {
      html += katex.outerHTML;
      continue;
    }
    if (child.tagName === 'BR') {
      html += '<br>';
      continue;
    }
    const inner = inlineHtml(child);
    if (child.tagName === 'A') {
      const href = (child as HTMLAnchorElement).href;
      html += href ? `<a href="${escapeHtml(href)}">${inner}</a>` : inner;
      continue;
    }
    const tags = inlineWrappers(child);
    html += tags.map((t) => `<${t}>`).join('') + inner + [...tags].reverse().map((t) => `</${t}>`).join('');
  }
  return html;
}

function linkBlock(block: Element): string {
  const link = block.querySelector<HTMLAnchorElement>('a[href]');
  const text = escapeHtml((block.textContent ?? '').trim());
  if (!link) return text ? `<p>${text}</p>` : '';
  return `<p><a href="${escapeHtml(link.href)}">${text || escapeHtml(link.href)}</a></p>`;
}

function tableBlock(block: Element): string {
  const rows = Array.from(block.querySelectorAll('tr'));
  if (rows.length === 0) return '';
  const row = (tr: Element, cell: 'th' | 'td') =>
    `<tr>${Array.from(tr.children)
      .map((td) => `<${cell}>${inlineHtml(td.querySelector(LEAF) ?? td)}</${cell}>`)
      .join('')}</tr>`;
  const [head, ...body] = rows;
  return `<table><thead>${row(head, 'th')}</thead><tbody>${body.map((tr) => row(tr, 'td')).join('')}</tbody></table>`;
}

const LIST_TAG: Record<string, 'ul' | 'ol'> = { bulleted_list: 'ul', to_do: 'ul', numbered_list: 'ol' };
const HEADING_TAG: Record<string, string> = { header: 'h1', sub_header: 'h2', sub_sub_header: 'h3' };

function listItem(block: Element, type: string): string {
  const leaf = ownLeaf(block);
  let item = leaf ? inlineHtml(leaf) : '';
  if (type === 'to_do') {
    const box = Array.from(block.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
      .find((input) => input.closest(BLOCK) === block);
    item = `<input type="checkbox"${box?.checked ? ' checked' : ''}>${item}`;
  }
  return `<li>${item}${renderBlocks(childBlocks(block))}</li>`;
}

function renderBlock(block: Element, type: string): string {
  const leaf = ownLeaf(block);
  const text = leaf ? inlineHtml(leaf) : '';
  const children = renderBlocks(childBlocks(block));

  if (HEADING_TAG[type]) {
    const tag = HEADING_TAG[type];
    return (text ? `<${tag}>${text}</${tag}>` : '') + children;
  }

  switch (type) {
    case 'divider':
      return '<hr>';
    case 'quote':
    case 'callout':
      return `<blockquote>${text ? `<p>${text}</p>` : ''}${children}</blockquote>`;
    case 'code': {
      const code = leaf?.textContent ?? '';
      return code ? `<pre><code>${escapeHtml(code)}</code></pre>` : '';
    }
    case 'image': {
      const img = block.querySelector('img');
      if (!img?.src) return '';
      const alt = escapeHtml(img.alt || leaf?.textContent?.trim() || '');
      return `<p><img src="${escapeHtml(img.src)}" alt="${alt}"></p>`;
    }
    case 'equation': {
      const katex = block.querySelector('.katex-display') ?? block.querySelector('.katex');
      return katex ? katex.outerHTML : '';
    }
    case 'table':
      return tableBlock(block);
    case 'page':
    case 'alias':
    case 'bookmark':
    case 'link_to_page':
      return linkBlock(block);
    default:
      // text, toggle, columns and anything new: its own text, then its children.
      return (text.trim() ? `<p>${text}</p>` : '') + children;
  }
}

/** Render sibling blocks, grouping consecutive list items into one list. */
function renderBlocks(blocks: Element[]): string {
  let html = '';
  let openList: 'ul' | 'ol' | null = null;
  for (const block of blocks) {
    // Notion keeps zero-size placeholder blocks with nothing inside.
    if (block.children.length === 0) continue;
    const type = blockType(block);
    const listTag = LIST_TAG[type] ?? null;
    if (openList && openList !== listTag) {
      html += `</${openList}>`;
      openList = null;
    }
    if (listTag) {
      if (!openList) {
        html += `<${listTag}>`;
        openList = listTag;
      }
      html += listItem(block, type);
    } else {
      html += renderBlock(block, type);
    }
  }
  if (openList) html += `</${openList}>`;
  return html;
}

/** The page body under `root` (`.notion-page-content`) as semantic HTML. */
export function notionContentToHtml(root: Element): string {
  return renderBlocks(childBlocks(root));
}
