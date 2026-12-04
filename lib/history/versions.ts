/**
 * Reading and writing versions in IndexedDB (see ./db.ts for the layout).
 *
 * Only this module touches the database. Whether a version is the
 * document's head lives in the documents store (localStorage), so checks
 * that depend on it belong to the callers in ./actions.ts.
 */

import type { VersionMeta, VersionReason } from '@/types/history';
import { countLineChanges } from '@/lib/diff/engine';
import {
  BY_DOC_SEQ,
  CONTENTS,
  VERSIONS,
  documentRange,
  openHistoryDb,
  requestResult,
  transactionDone,
} from './db';

interface StoredContent {
  id: string;
  content: string;
}

/** First 32 hex digits of the text's SHA-256, like local image ids. */
export async function hashText(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)]
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface CreateVersionInput {
  documentId: string;
  parentId: string | null;
  content: string;
  title: string;
  label?: string;
  reason: VersionReason;
}

export async function createVersion(input: CreateVersionInput): Promise<VersionMeta> {
  const { documentId, parentId, content, title, reason } = input;
  const label = input.label?.trim() || undefined;

  // Everything that needs awaiting happens before the transaction opens:
  // an IndexedDB transaction commits as soon as it has nothing left to do.
  const hash = await hashText(content);
  const parentContent = parentId ? await getVersionContent(parentId) : undefined;
  const stats = parentContent === undefined ? null : await countLineChanges(parentContent, content);

  const db = await openHistoryDb();
  const tx = db.transaction([VERSIONS, CONTENTS], 'readwrite');
  const versions = tx.objectStore(VERSIONS);

  // The next seq is read inside the transaction, so two tabs keeping a
  // version at once still get different numbers.
  const last = await requestResult(
    versions.index(BY_DOC_SEQ).openCursor(documentRange(documentId), 'prev'),
  );
  const seq = last ? (last.value as VersionMeta).seq + 1 : 1;

  const meta: VersionMeta = {
    id: crypto.randomUUID(),
    documentId,
    parentId,
    seq,
    createdAt: Date.now(),
    title,
    ...(label && { label }),
    reason,
    hash,
    size: content.length,
    stats,
  };
  versions.add(meta);
  tx.objectStore(CONTENTS).add({ id: meta.id, content } satisfies StoredContent);
  await transactionDone(tx);
  return meta;
}

/** A document's versions, newest (highest seq) first. */
export async function listVersions(documentId: string): Promise<VersionMeta[]> {
  const db = await openHistoryDb();
  const tx = db.transaction(VERSIONS, 'readonly');
  const all = await requestResult(
    tx.objectStore(VERSIONS).index(BY_DOC_SEQ).getAll(documentRange(documentId)),
  );
  return (all as VersionMeta[]).reverse();
}

export async function getVersion(versionId: string): Promise<VersionMeta | undefined> {
  const db = await openHistoryDb();
  const tx = db.transaction(VERSIONS, 'readonly');
  return (await requestResult(tx.objectStore(VERSIONS).get(versionId))) as VersionMeta | undefined;
}

export async function getVersionContent(versionId: string): Promise<string | undefined> {
  const db = await openHistoryDb();
  const tx = db.transaction(CONTENTS, 'readonly');
  const stored = (await requestResult(tx.objectStore(CONTENTS).get(versionId))) as StoredContent | undefined;
  return stored?.content;
}

/** Set or clear (null or blank) a version's name. */
export async function labelVersion(versionId: string, label: string | null): Promise<VersionMeta> {
  const db = await openHistoryDb();
  const tx = db.transaction(VERSIONS, 'readwrite');
  const store = tx.objectStore(VERSIONS);
  const meta = (await requestResult(store.get(versionId))) as VersionMeta | undefined;
  if (!meta) throw new Error(`Version ${versionId} not found`);
  const trimmed = label?.trim();
  const updated: VersionMeta = { ...meta };
  if (trimmed) updated.label = trimmed;
  else delete updated.label;
  store.put(updated);
  await transactionDone(tx);
  return updated;
}

/**
 * Delete a version. Versions that continued from it now continue from its
 * parent, so the tree stays connected.
 */
export async function deleteVersion(versionId: string): Promise<void> {
  const db = await openHistoryDb();
  const tx = db.transaction([VERSIONS, CONTENTS], 'readwrite');
  const versions = tx.objectStore(VERSIONS);
  const meta = (await requestResult(versions.get(versionId))) as VersionMeta | undefined;
  if (!meta) {
    await transactionDone(tx);
    return;
  }
  const siblings = (await requestResult(
    versions.index(BY_DOC_SEQ).getAll(documentRange(meta.documentId)),
  )) as VersionMeta[];
  for (const child of siblings.filter((v) => v.parentId === versionId)) {
    versions.put({ ...child, parentId: meta.parentId });
  }
  versions.delete(versionId);
  tx.objectStore(CONTENTS).delete(versionId);
  await transactionDone(tx);
}

/** Delete all of a document's versions; resolves to how many there were. */
export async function deleteDocumentHistory(documentId: string): Promise<number> {
  const db = await openHistoryDb();
  const tx = db.transaction([VERSIONS, CONTENTS], 'readwrite');
  const versions = tx.objectStore(VERSIONS);
  const ids = (await requestResult(
    versions.index(BY_DOC_SEQ).getAllKeys(documentRange(documentId)),
  )) as string[];
  const contents = tx.objectStore(CONTENTS);
  for (const id of ids) {
    versions.delete(id);
    contents.delete(id);
  }
  await transactionDone(tx);
  return ids.length;
}

export async function countVersions(documentId: string): Promise<number> {
  const db = await openHistoryDb();
  const tx = db.transaction(VERSIONS, 'readonly');
  return requestResult(tx.objectStore(VERSIONS).index(BY_DOC_SEQ).count(documentRange(documentId)));
}
