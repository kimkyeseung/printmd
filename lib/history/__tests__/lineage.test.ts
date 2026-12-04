import { describe, expect, it } from 'vitest';
import { countLaterVersions, describeVersion, headLineage } from '../lineage';
import type { VersionMeta } from '@/types/history';

function v(seq: number, parentSeq: number | null): VersionMeta {
  return {
    id: `v${seq}`,
    documentId: 'doc',
    parentId: parentSeq === null ? null : `v${parentSeq}`,
    seq,
    createdAt: seq,
    title: 'doc',
    reason: 'manual',
    hash: '',
    size: 0,
    stats: null,
  };
}

// v1 → v2 → v3 → v4 → v5, then back to v3 and on to v6.
const branched = [v(1, null), v(2, 1), v(3, 2), v(4, 3), v(5, 4), v(6, 3)];

describe('headLineage', () => {
  it('follows parents from the head', () => {
    expect([...headLineage(branched, 'v6')].sort()).toEqual(['v1', 'v2', 'v3', 'v6']);
  });

  it('is empty without a head', () => {
    expect(headLineage(branched, undefined).size).toBe(0);
  });

  it('stops at a missing parent', () => {
    expect([...headLineage([v(2, 1), v(3, 2)], 'v3')]).toEqual(['v3', 'v2']);
  });
});

describe('describeVersion', () => {
  const lineage = headLineage(branched, 'v6');
  const describe_ = (seq: number) => describeVersion(branched[seq - 1], branched, lineage, 'v6');

  it('marks the head', () => {
    expect(describe_(6).isHead).toBe(true);
    expect(describe_(5).isHead).toBe(false);
  });

  it('marks versions left on another branch', () => {
    expect(describe_(4).offLineage).toBe(true);
    expect(describe_(5).offLineage).toBe(true);
    expect(describe_(3).offLineage).toBe(false);
  });

  it('says where a version continues from when it is not the one kept just before', () => {
    expect(describe_(6).continuesFrom).toBe(3);
    expect(describe_(5).continuesFrom).toBeNull();
    expect(describe_(1).continuesFrom).toBeNull();
  });

  it('does not mark anything off the lineage when the document has no head', () => {
    const none = headLineage(branched, undefined);
    expect(describeVersion(branched[0], branched, none, undefined).offLineage).toBe(false);
  });
});

describe('countLaterVersions', () => {
  it('counts versions kept after the given one', () => {
    expect(countLaterVersions(branched, 3)).toBe(3);
    expect(countLaterVersions(branched, 6)).toBe(0);
  });
});
