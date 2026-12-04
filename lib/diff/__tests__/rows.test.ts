import { describe, expect, it } from 'vitest';
import { changeStarts, foldRows, mergeParts, pairChangeBlock, similarity, type Line, type Row } from '../rows';

const line = (no: number, text: string): Line => ({ no, text });
const equal = (no: number): Row => ({ kind: 'equal', left: line(no, `same ${no}`), right: line(no, `same ${no}`) });

describe('similarity', () => {
  it('is 1 for identical lines and 0 for lines with nothing in common', () => {
    expect(similarity('결제 오류 수정', '결제 오류 수정')).toBe(1);
    expect(similarity('alpha beta', 'gamma delta')).toBe(0);
  });

  it('ignores spaces', () => {
    expect(similarity('a  b', 'a b')).toBe(1);
  });
});

describe('pairChangeBlock', () => {
  it('pairs similar lines at the same position as changed lines', () => {
    const rows = pairChangeBlock([line(3, '- 로그인 화면 개선')], [line(3, '- 로그인 화면 개선 및 접근성 점검')]);
    expect(rows.map((r) => r.kind)).toEqual(['mod']);
  });

  it('shows unlike lines as removed then added', () => {
    const rows = pairChangeBlock([line(1, 'completely different')], [line(1, 'nothing alike here')]);
    expect(rows.map((r) => r.kind)).toEqual(['del', 'add']);
  });

  it('keeps extra lines on the longer side', () => {
    const rows = pairChangeBlock(
      [line(1, 'keep this line')],
      [line(1, 'keep this line too'), line(2, 'a brand new line')],
    );
    expect(rows.map((r) => r.kind)).toEqual(['mod', 'add']);
  });

  it('passes paired lines to the highlighter', () => {
    const rows = pairChangeBlock([line(1, 'a b')], [line(1, 'a c b')], () => [
      [{ text: 'a b', kind: 'equal' }],
      [{ text: 'a ', kind: 'equal' }, { text: 'c ', kind: 'add' }, { text: 'b', kind: 'equal' }],
    ]);
    expect(rows[0]).toMatchObject({ kind: 'mod', right: { parts: [{}, { kind: 'add' }, {}] } });
  });
});

describe('changeStarts', () => {
  it('marks the first row of each run of changes', () => {
    const rows: Row[] = [
      equal(1),
      { kind: 'del', left: line(2, 'x') },
      { kind: 'add', right: line(2, 'y') },
      equal(3),
      { kind: 'add', right: line(4, 'z') },
    ];
    expect(changeStarts(rows)).toEqual([1, 4]);
  });
});

describe('foldRows', () => {
  const changed: Row = { kind: 'add', right: line(0, 'new') };

  it('folds a long unchanged run between changes, keeping 3 lines of context on each side', () => {
    const rows = [changed, ...Array.from({ length: 20 }, (_, i) => equal(i + 1)), changed];
    const out = foldRows(rows);
    expect(out.map((r) => r.kind)).toEqual(['add', 'equal', 'equal', 'equal', 'fold', 'equal', 'equal', 'equal', 'add']);
    expect(out[4]).toEqual({ kind: 'fold', start: 4, count: 14 });
  });

  it('keeps no context before the first change or after the last', () => {
    const rows = [...Array.from({ length: 10 }, (_, i) => equal(i + 1)), changed, ...Array.from({ length: 10 }, (_, i) => equal(i + 11))];
    const out = foldRows(rows);
    expect(out[0]).toEqual({ kind: 'fold', start: 0, count: 7 });
    expect(out[out.length - 1]).toEqual({ kind: 'fold', start: 14, count: 7 });
  });

  it('does not fold runs that would hide fewer than 4 lines', () => {
    const rows = [changed, ...Array.from({ length: 9 }, (_, i) => equal(i + 1)), changed];
    expect(foldRows(rows).some((r) => r.kind === 'fold')).toBe(false);
  });
});

describe('mergeParts', () => {
  it('joins neighbours of the same kind and drops empty parts', () => {
    expect(
      mergeParts([
        { text: 'a', kind: 'equal' },
        { text: ' ', kind: 'equal' },
        { text: '', kind: 'add' },
        { text: 'b', kind: 'add' },
      ]),
    ).toEqual([
      { text: 'a ', kind: 'equal' },
      { text: 'b', kind: 'add' },
    ]);
  });
});
