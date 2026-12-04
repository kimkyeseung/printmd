/**
 * How versions relate to "you're here" (the document's head version), for
 * the history list. Pure functions over the version metadata.
 */

import type { VersionMeta } from '@/types/history';

/** The head version and every version it continues from. */
export function headLineage(versions: VersionMeta[], headId: string | undefined): Set<string> {
  const byId = new Map(versions.map((v) => [v.id, v]));
  const lineage = new Set<string>();
  let current = headId ? byId.get(headId) : undefined;
  while (current && !lineage.has(current.id)) {
    lineage.add(current.id);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return lineage;
}

export interface VersionDescription {
  isHead: boolean;
  /** Not an ancestor of the head: a branch left behind by going back to an older version. */
  offLineage: boolean;
  /**
   * The parent's seq when the parent is not simply the version kept just
   * before this one ("continues from v3"); null otherwise.
   */
  continuesFrom: number | null;
}

/**
 * @param versions all of the document's versions, any order
 * @param lineage  from headLineage()
 */
export function describeVersion(
  version: VersionMeta,
  versions: VersionMeta[],
  lineage: Set<string>,
  headId: string | undefined,
): VersionDescription {
  let continuesFrom: number | null = null;
  if (version.parentId) {
    const parent = versions.find((v) => v.id === version.parentId);
    const previousSeq = Math.max(0, ...versions.filter((v) => v.seq < version.seq).map((v) => v.seq));
    if (parent && parent.seq !== previousSeq) continuesFrom = parent.seq;
  }
  return {
    isHead: version.id === headId,
    offLineage: lineage.size > 0 && !lineage.has(version.id),
    continuesFrom,
  };
}

/** Versions kept after `seq`, for "the 3 later versions are still in the history". */
export function countLaterVersions(versions: VersionMeta[], seq: number): number {
  return versions.filter((v) => v.seq > seq).length;
}
