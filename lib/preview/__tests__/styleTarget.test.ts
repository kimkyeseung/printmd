import { describe, it, expect } from 'vitest';
import { resolveStyleTarget } from '../styleTarget';
import { parseMarkdown } from '@/lib/markdown/parser';

function render(markdown: string) {
  const root = document.createElement('article');
  root.className = 'preview-content';
  root.innerHTML = parseMarkdown(markdown);
  document.body.appendChild(root);
  return root;
}

const pick = (root: HTMLElement, selector: string) => resolveStyleTarget(root.querySelector(selector), root);

describe('resolveStyleTarget', () => {
  it('maps headings, paragraphs and inline code', () => {
    const root = render('## Title\n\nSome **bold** and `code` [link](https://x.y)');
    expect(pick(root, 'h2').element).toBe('h2');
    expect(pick(root, 'strong').element).toBe('paragraph');
    expect(pick(root, 'a').element).toBe('paragraph');
    expect(pick(root, 'p code').element).toBe('inlineCode');
  });

  it('maps code blocks to the <pre> box', () => {
    const root = render('```js\nconst a = 1;\n```');
    const target = pick(root, 'pre code span') ;
    expect(target.element).toBe('code');
    expect(target.node.tagName).toBe('PRE');
  });

  it('maps list items to their list, and task items to the task list', () => {
    const root = render('- a\n- b\n\n1. one\n\n- [ ] todo\n- [x] done');
    expect(pick(root, 'ul:not(.task-list) li').element).toBe('bulletList');
    expect(pick(root, 'ul:not(.task-list) li').node.tagName).toBe('UL');
    expect(pick(root, 'ol li').element).toBe('orderedList');
    expect(pick(root, '.task-list-item:not(.task-list-item-checked)').element).toBe('todoList');
    expect(pick(root, '.task-list-item-checked').element).toBe('todoChecked');
  });

  it('counts paragraphs inside quotes, alerts and tables as their container', () => {
    const root = render('> quote\n\n> [!WARNING]\n> careful\n\n| A |\n|---|\n| 1 |');
    expect(pick(root, 'blockquote p').element).toBe('blockquote');
    const alert = pick(root, '.markdown-alert p');
    expect(alert).toMatchObject({ element: 'alert', alertKind: 'warning' });
    expect(pick(root, '.markdown-alert-icon').element).toBe('alert');
    expect(pick(root, 'td').element).toBe('table');
    expect(pick(root, 'td').node.tagName).toBe('TABLE');
  });

  it('maps front matter, images, rules and the page', () => {
    const root = render('---\ntitle: x\n---\n\n![a](b.png)\n\n---\n');
    expect(pick(root, 'table.frontmatter th').element).toBe('frontmatter');
    expect(pick(root, 'img').element).toBe('image');
    expect(pick(root, 'hr').element).toBe('hr');
    expect(resolveStyleTarget(root, root)).toEqual({ element: 'page', node: root });
  });
});
