import { describe, it, expect } from 'vitest';
import { anchorOnPage, blocksInRange } from '../pageSlices';

describe('blocksInRange', () => {
  const blocks = [
    { top: 0, bottom: 100 },
    { top: 120, bottom: 300 },
    { top: 300, bottom: 300 }, // an empty marker
    { top: 320, bottom: 900 },
    { top: 920, bottom: 1000 },
  ];

  it('picks every block reaching into the range', () => {
    expect(blocksInRange(blocks, 0, 50)).toEqual([0, 0]);
    expect(blocksInRange(blocks, 90, 130)).toEqual([0, 1]);
    expect(blocksInRange(blocks, 400, 500)).toEqual([3, 3]);
    expect(blocksInRange(blocks, 250, 950)).toEqual([1, 4]);
  });

  it('leaves out blocks that only touch the range', () => {
    expect(blocksInRange(blocks, 100, 120)).toBeNull();
    expect(blocksInRange(blocks, 900, 920)).toBeNull();
  });

  it('keeps an empty block inside the range', () => {
    expect(blocksInRange(blocks, 300, 310)).toEqual([2, 2]);
  });

  it('finds nothing past the end or in an empty document', () => {
    expect(blocksInRange(blocks, 1000, 2000)).toBeNull();
    expect(blocksInRange([], 0, 100)).toBeNull();
  });
});

describe('anchorOnPage', () => {
  it('puts each anchor on exactly one page', () => {
    const pages = [0, 1000, 2000, Infinity];
    for (const top of [0, 999, 1000, 1500, 2000, 5000]) {
      const owners = pages.slice(0, -1).filter((start, i) => anchorOnPage(top, start, pages[i + 1]));
      expect(owners, String(top)).toHaveLength(1);
    }
    expect(anchorOnPage(1000, 0, 1000)).toBe(false);
    expect(anchorOnPage(1000, 1000, 2000)).toBe(true);
  });
});
