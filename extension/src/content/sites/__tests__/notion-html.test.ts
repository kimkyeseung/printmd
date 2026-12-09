import { describe, it, expect } from 'vitest';
import { notionContentToHtml } from '../notion-html';
import { htmlToMarkdown } from '@/lib/editor/htmlPaste';

/** A block the way Notion's editor renders it: divs, a class, a text leaf. */
function block(type: string, text: string, opts: { checked?: boolean; children?: string; extra?: string } = {}) {
  const box = opts.checked === undefined ? '' : `<div><input type="checkbox"${opts.checked ? ' checked' : ''}></div>`;
  const leaf = text === '' ? '' : `<div><div contenteditable="true" data-content-editable-leaf="true">${text}</div></div>`;
  const children = opts.children ? `<div class="notion-block-children">${opts.children}</div>` : '';
  return `<div class="notion-selectable notion-${type}-block" data-block-id="${Math.random()}"><div><div>${box}${leaf}${opts.extra ?? ''}</div>${children}</div></div>`;
}

function convert(inner: string): string {
  const root = document.createElement('div');
  root.className = 'notion-page-content';
  root.innerHTML = inner;
  return htmlToMarkdown(notionContentToHtml(root));
}

describe('notionContentToHtml', () => {
  it('rebuilds headings, paragraphs, quotes and dividers', () => {
    const md = convert(
      block('header', 'Plan') +
        block('text', 'Intro text') +
        block('sub_header', 'Details') +
        block('quote', 'Quoted') +
        block('divider', '', { extra: '<div role="separator"></div>' })
    );
    expect(md).toBe('# Plan\n\nIntro text\n\n## Details\n\n> Quoted\n\n---');
  });

  it('groups list items into lists and keeps nesting', () => {
    const md = convert(
      block('bulleted_list', 'One', { children: block('bulleted_list', 'One.a') }) +
        block('bulleted_list', 'Two') +
        block('numbered_list', 'First') +
        block('numbered_list', 'Second')
    );
    expect(md).toBe('- One\n  - One.a\n- Two\n\n1. First\n2. Second');
  });

  it('turns to-dos into task list items with their checked state', () => {
    const md = convert(block('to_do', 'Done', { checked: true }) + block('to_do', 'Open', { checked: false }));
    expect(md).toBe('- [x] Done\n- [ ] Open');
  });

  it('keeps bold, italic, strikethrough, inline code and links', () => {
    const md = convert(
      block(
        'text',
        'a <span style="font-weight:600">bold</span> <span style="font-style:italic">it</span> ' +
          '<span style="text-decoration:line-through">old</span> ' +
          '<span style="font-family:&quot;SFMono-Regular&quot;, Menlo, monospace">x()</span> ' +
          '<a href="https://example.com/">link</a>'
      )
    );
    expect(md).toBe('a **bold** *it* ~old~ `x()` [link](https://example.com/)');
  });

  it('writes code blocks as fenced code and escapes their text', () => {
    const md = convert(block('code', 'if (a < b) {}'));
    expect(md).toBe('```\nif (a < b) {}\n```');
  });

  it('links sub-pages and skips Notion’s empty placeholder blocks', () => {
    const page =
      '<div class="notion-selectable notion-page-block" data-block-id="p"><div><a href="https://app.notion.com/p/Child-1">Child page</a></div></div>';
    const placeholder = '<div class="notion-selectable notion-to_do-block" data-block-id="e"></div>';
    const md = convert(page + placeholder + block('text', 'After'));
    expect(md).toBe('[Child page](https://app.notion.com/p/Child-1)\n\nAfter');
  });

  it('renders simple tables with the first row as the header', () => {
    const table =
      '<div class="notion-selectable notion-table-block" data-block-id="t"><table><tbody>' +
      '<tr><td>Name</td><td>Qty</td></tr><tr><td>Apple</td><td>3</td></tr>' +
      '</tbody></table></div>';
    expect(convert(table)).toBe('| Name | Qty |\n| --- | --- |\n| Apple | 3 |');
  });
});
