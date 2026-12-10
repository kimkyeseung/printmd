import { describe, it, expect } from 'vitest';
import { countOccurrences, findCodeSpot, findSourceSpot } from '../sourceSpot';

const source = [
  '# Title', //                          0
  '', //                                 1
  'See the [docs](https://x.dev/docs) and the docs index.', // 2
  'More text here.', //                  3
  '', //                                 4
  '| Name | Value |', //                 5
  '|------|-------|', //                 6
  '| a    | apple |', //                 7
  '', //                                 8
  '- item', //                           9
  '    ```js', //                        10
  '    const a = a + 1;', //             11
  '    ```', //                          12
].join('\n');

describe('findSourceSpot', () => {
  it('finds the clicked word in the block', () => {
    expect(findSourceSpot(source, { startLine: 3, endLine: 4 }, 'text', 0)).toEqual({
      line: 3,
      column: 5,
      length: 4,
    });
  });

  it('picks the same occurrence as in the rendered block', () => {
    // Rendered "See the docs and the docs index." — the source's 2nd hit is in the URL.
    expect(findSourceSpot(source, { startLine: 2, endLine: 4 }, 'docs', 0).column).toBe(9);
    expect(findSourceSpot(source, { startLine: 2, endLine: 4 }, 'the', 1).column).toBe(39);
  });

  it('searches every line of a multi-line block', () => {
    expect(findSourceSpot(source, { startLine: 2, endLine: 4 }, 'More', 0)).toEqual({
      line: 3,
      column: 0,
      length: 4,
    });
  });

  it('trims the selection Windows makes on double-click', () => {
    expect(findSourceSpot(source, { startLine: 7, endLine: 8 }, 'apple ', 0)).toEqual({
      line: 7,
      column: 9,
      length: 5,
    });
  });

  it('falls back to the last occurrence, then to the start of the block', () => {
    expect(findSourceSpot(source, { startLine: 3, endLine: 4 }, 'text', 5).column).toBe(5);
    expect(findSourceSpot(source, { startLine: 0, endLine: 1 }, 'missing', 0)).toEqual({
      line: 0,
      column: 0,
      length: 0,
    });
    expect(findSourceSpot(source, { startLine: 11, endLine: 12 }, '', 0)).toEqual({
      line: 11,
      column: 4,
      length: 0,
    });
  });

  it('keeps out-of-range lines inside the document', () => {
    expect(findSourceSpot(source, { startLine: 99, endLine: 100 }, 'x', 0).line).toBe(12);
  });
});

describe('findCodeSpot', () => {
  it('maps a rendered code line to its source line, past the fence indentation', () => {
    // Clicked the second "a" on code line 0.
    expect(findCodeSpot(source, 10, 0, 'a', 1)).toEqual({ line: 11, column: 14, length: 1 });
  });

  it('falls back to the start of the line', () => {
    expect(findCodeSpot(source, 10, 0, 'zzz', 0)).toEqual({ line: 11, column: 4, length: 0 });
  });
});

describe('countOccurrences', () => {
  it('counts without overlaps and ignores an empty needle', () => {
    expect(countOccurrences('aaaa', 'aa')).toBe(2);
    expect(countOccurrences('abc', '')).toBe(0);
  });
});
