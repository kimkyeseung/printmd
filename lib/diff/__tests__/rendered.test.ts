import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '@/lib/markdown/parser';
import { sanitizeHtml } from '@/lib/markdown/sanitizer';
import { DEFAULT_COMPARE_OPTIONS, type CompareOptions } from '@/types/history';
import { diffRenderedHtml } from '../rendered';

const labels = { added: '추가: ', removed: '삭제: ' };

async function compare(before: string, after: string, options: Partial<CompareOptions> = {}) {
  const result = await diffRenderedHtml(
    sanitizeHtml(parseMarkdown(before)),
    sanitizeHtml(parseMarkdown(after)),
    { ...DEFAULT_COMPARE_OPTIONS, ...options },
    labels,
  );
  const root = document.createElement('div');
  root.innerHTML = result.html;
  // Text as seen, without the screen-reader labels.
  for (const label of root.querySelectorAll('.sr-only')) label.remove();
  return { ...result, root };
}

const texts = (root: Element, selector: string) =>
  Array.from(root.querySelectorAll(selector), (el) => el.textContent?.trim());

describe('diffRenderedHtml', () => {
  it('marks changed words inside a paragraph and keeps its formatting', async () => {
    const { root, changes } = await compare(
      '회의는 **목요일 오후 2시**에 [본사](https://example.com)에서 합니다.\n',
      '회의는 **금요일 오전 10시**에 [본사](https://example.com)에서 합니다.\n',
    );
    expect(changes).toBe(1);
    const p = root.querySelector('p')!;
    expect(p.getAttribute('data-diff')).toBe('mod');
    // Words with only spaces between them are struck out and replaced as one.
    expect(texts(p, 'del.diff-del')).toEqual(['목요일 오후 2']);
    expect(texts(p, 'ins.diff-ins')).toEqual(['금요일 오전 10']);
    // The changed words are still bold, and the unchanged link is untouched.
    expect(p.querySelector('strong del.diff-del')).not.toBeNull();
    expect(p.querySelector('strong ins.diff-ins')).not.toBeNull();
    expect(p.querySelector('a')?.getAttribute('href')).toBe('https://example.com');
    expect(p.querySelector('a')?.textContent).toBe('본사');
  });

  it('marks blocks found on one side only as added or removed', async () => {
    const { root, changes } = await compare(
      '# 주간 보고\n\n지난주 이야기.\n\n- 로그인 개선\n- 결제 오류 수정\n',
      '# 주간 보고\n\n- 로그인 개선\n- 결제 오류 수정\n- 버전 기록 기획\n',
    );
    expect(root.querySelector('p[data-diff="del"]')?.textContent).toBe('지난주 이야기.');
    expect(texts(root, 'li[data-diff="add"]')).toEqual(['버전 기록 기획']);
    // The list is still one list, with the unchanged items left alone.
    expect(root.querySelectorAll('ul')).toHaveLength(1);
    expect(root.querySelectorAll('li:not([data-diff])')).toHaveLength(2);
    expect(changes).toBe(2);
  });

  it('labels whole added and removed blocks for screen readers', async () => {
    const result = await diffRenderedHtml(
      sanitizeHtml(parseMarkdown('하나\n\n둘\n')),
      sanitizeHtml(parseMarkdown('하나\n\n셋은 완전히 다른 문장\n')),
      DEFAULT_COMPARE_OPTIONS,
      labels,
    );
    const root = document.createElement('div');
    root.innerHTML = result.html;
    expect(root.querySelector('[data-diff="del"] .sr-only')?.textContent).toBe('삭제: ');
    expect(root.querySelector('[data-diff="add"] .sr-only')?.textContent).toBe('추가: ');
  });

  it('keeps table cells in their columns', async () => {
    const { root, changes } = await compare(
      '| 항목 | 건수 |\n| --- | --- |\n| 로그인 | 12 |\n| 결제 | 3 |\n',
      '| 항목 | 건수 |\n| --- | --- |\n| 로그인 | 15 |\n| 결제 | 3 |\n',
    );
    expect(changes).toBe(1);
    const rows = root.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0].querySelectorAll('td')).toHaveLength(2);
    const cell = rows[0].querySelectorAll('td')[1];
    expect(cell.getAttribute('data-diff')).toBe('mod');
    expect(texts(cell, 'del')).toEqual(['12']);
    expect(texts(cell, 'ins')).toEqual(['15']);
  });

  it('finds nothing when only the way it is written changed', async () => {
    const { changes, root } = await compare('* 하나\n* 둘\n\n__굵게__\n', '- 하나\n- 둘\n\n**굵게**\n');
    expect(changes).toBe(0);
    expect(root.querySelector('[data-diff]')).toBeNull();
  });

  it('compares code blocks line by line inside one block', async () => {
    const { root, changes } = await compare(
      '```js\nconst a = 1;\nconsole.log(a);\n```\n',
      '```js\nconst a = 2;\nconsole.log(a);\n```\n',
    );
    expect(changes).toBe(1);
    expect(root.querySelectorAll('pre')).toHaveLength(1);
    expect(texts(root, 'pre del')).toEqual(['1']);
    expect(texts(root, 'pre ins')).toEqual(['2']);
    expect(root.querySelector('pre')?.textContent).toBe('const a = 12;\nconsole.log(a);\n');
  });

  it('shows a changed formula as the old one and the new one', async () => {
    const { root, changes } = await compare('$$\nx^2\n$$\n', '$$\nx^3\n$$\n');
    expect(changes).toBe(1);
    expect(root.querySelector('.math-block[data-diff="del"]')).not.toBeNull();
    expect(root.querySelector('.math-block[data-diff="add"]')).not.toBeNull();
  });

  it('puts each replaced block right before the one that replaced it', async () => {
    const { root } = await compare(
      '$$\nx^2\n$$\n\n> [!NOTE]\n> 월요일까지 공유\n',
      '$$\nx^3\n$$\n\n> [!WARNING]\n> 수요일까지 공유\n',
    );
    const order = Array.from(root.children, (el) => `${el.className.split(' ')[0]}:${el.getAttribute('data-diff')}`);
    expect(order).toEqual(['math-block:del', 'math-block:add', 'markdown-alert:del', 'markdown-alert:add']);
  });

  it('shows a ticked checkbox as a change', async () => {
    const { root, changes } = await compare('- [ ] 배포\n', '- [x] 배포\n');
    expect(changes).toBe(1);
    expect(root.querySelector('del input[type="checkbox"]:not([checked])')).not.toBeNull();
    expect(root.querySelector('ins input[type="checkbox"][checked]')).not.toBeNull();
  });

  it('numbers neighbouring changed blocks as one change', async () => {
    const { root, changes } = await compare(
      '하나\n\n둘\n\n셋\n\n넷째 문단\n',
      '하나\n\n전혀 다른 문장이 들어옴\n\n셋\n\n넷째 문단 수정\n',
    );
    expect(changes).toBe(2);
    const numbers = Array.from(root.querySelectorAll('[data-diff-change]'), (el) => el.getAttribute('data-diff-change'));
    expect(numbers).toEqual(['0', '0', '1']);
  });

  it('can ignore whitespace-only changes', async () => {
    const before = '쉼표,띄어쓰기\n';
    const after = '쉼표, 띄어쓰기\n';
    expect((await compare(before, after)).changes).toBe(1);
    expect((await compare(before, after, { ignoreWhitespace: true })).changes).toBe(0);
  });

  it('highlights by character when asked', async () => {
    const { root } = await compare('colour\n', 'color\n', { granularity: 'char' });
    expect(texts(root, 'del')).toEqual(['u']);
    expect(root.querySelector('ins')).toBeNull();
  });

  it('keeps the text of a list item paired with its changed sublist', async () => {
    const { root } = await compare('- 상위 항목\n  - 하위 하나\n', '- 상위 항목 수정\n  - 하위 하나\n  - 하위 둘\n');
    expect(root.querySelectorAll('ul ul')).toHaveLength(1);
    expect(texts(root, 'span[data-diff="mod"] ins')).toEqual(['수정']);
    expect(texts(root, 'ul ul li[data-diff="add"]')).toEqual(['하위 둘']);
  });

  it('drops the ids of removed headings so links go to the kept ones', async () => {
    const { root } = await compare('## 계획\n\n본문\n', '본문\n');
    const removed = root.querySelector('h2[data-diff="del"]')!;
    expect(removed.hasAttribute('id')).toBe(false);
  });
});
