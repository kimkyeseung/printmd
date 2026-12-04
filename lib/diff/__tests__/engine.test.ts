import { describe, expect, it } from 'vitest';
import { countLineChanges, diffDocuments } from '../engine';
import { DEFAULT_COMPARE_OPTIONS } from '@/types/history';

const before = `# 주간 보고서
## 이번 주 한 일
- 로그인 화면 개선
- 결제 오류 수정
## 다음 주 계획
- 알림 기능 설계
`;

const after = `# 주간 보고서
## 이번 주 한 일
- 로그인 화면 개선 및 접근성 점검
- 결제 오류 수정
- 버전 기록 기획
## 다음 주 계획
- 비교 화면 시안
`;

describe('diffDocuments', () => {
  it('pairs changed lines, counts lines and finds each run of changes', async () => {
    const result = await diffDocuments(before, after, DEFAULT_COMPARE_OPTIONS);
    expect(result.rows.map((r) => r.kind)).toEqual(['equal', 'equal', 'mod', 'equal', 'add', 'equal', 'del', 'add']);
    expect(result.stats).toEqual({ added: 3, removed: 2 });
    expect(result.changeStarts).toEqual([2, 4, 6]);
    expect(result.degraded).toBe(false);
  });

  it('highlights only the added words in a changed line', async () => {
    const result = await diffDocuments(before, after, DEFAULT_COMPARE_OPTIONS);
    const mod = result.rows[2];
    if (mod.kind !== 'mod') throw new Error('expected a changed line');
    expect(mod.right.parts?.filter((p) => p.kind === 'add').map((p) => p.text.trim())).toEqual(['및 접근성 점검']);
    expect(mod.left.parts?.every((p) => p.kind === 'equal')).toBe(true);
  });

  it('keeps each side’s own line numbers', async () => {
    const result = await diffDocuments(before, after, DEFAULT_COMPARE_OPTIONS);
    const last = result.rows[result.rows.length - 1];
    expect(last).toMatchObject({ kind: 'add', right: { no: 7 } });
  });

  it('treats Windows line endings and a missing final newline as the same text', async () => {
    const result = await diffDocuments('a\r\nb\r\n', 'a\nb', DEFAULT_COMPARE_OPTIONS);
    expect(result.rows.every((r) => r.kind === 'equal')).toBe(true);
  });

  it('can ignore whitespace changes', async () => {
    const result = await diffDocuments('a  b\n', 'a b\n', { ...DEFAULT_COMPARE_OPTIONS, ignoreWhitespace: true });
    expect(result.stats).toEqual({ added: 0, removed: 0 });
  });

  it('highlights characters when asked', async () => {
    const result = await diffDocuments('colour\n', 'color\n', { ...DEFAULT_COMPARE_OPTIONS, granularity: 'char' });
    const row = result.rows[0];
    if (row.kind !== 'mod') throw new Error('expected a changed line');
    expect(row.left.parts?.find((p) => p.kind === 'del')?.text).toBe('u');
  });

  it('handles empty documents', async () => {
    const result = await diffDocuments('', 'new\n', DEFAULT_COMPARE_OPTIONS);
    expect(result.rows).toEqual([{ kind: 'add', right: { no: 1, text: 'new' } }]);
  });
});

describe('countLineChanges', () => {
  it('counts added and removed lines', async () => {
    expect(await countLineChanges(before, after)).toEqual({ added: 3, removed: 2 });
  });
});
