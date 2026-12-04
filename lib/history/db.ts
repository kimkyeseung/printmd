/**
 * The IndexedDB database behind version history.
 *
 * Documents live in localStorage, which holds a few MB at most, so versions
 * go here instead (as local images do, see lib/images/localImages.ts).
 *
 * Two stores, written together in one transaction:
 * - `versions`: metadata only, so the history list stays quick to read
 *   however many versions there are.
 * - `contents`: `{ id, content }`, the text of each version, read only to
 *   view, compare or go back to it.
 */

export const DB_NAME = 'printmd-history';
const DB_VERSION = 1;

export const VERSIONS = 'versions';
export const CONTENTS = 'contents';
/** `[documentId, seq]` — a document's versions in order; also gives the next seq. */
export const BY_DOC_SEQ = 'byDocSeq';

let dbPromise: Promise<IDBDatabase> | null = null;

export function isHistoryAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function openHistoryDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      const versions = db.createObjectStore(VERSIONS, { keyPath: 'id' });
      versions.createIndex(BY_DOC_SEQ, ['documentId', 'seq'], { unique: true });
      db.createObjectStore(CONTENTS, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      // Another tab upgrading the schema later must not be blocked by this one.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  return dbPromise;
}

/** For tests: forget the open connection so a fresh database is used. */
export function resetHistoryDbForTests(): void {
  dbPromise = null;
}

/** Resolve with a request's result. */
export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Resolve once a transaction has committed, or reject if it aborts. */
export function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new DOMException('Transaction aborted', 'AbortError'));
  });
}

/** The range of `[documentId, seq]` keys belonging to one document. */
export function documentRange(documentId: string): IDBKeyRange {
  return IDBKeyRange.bound([documentId, -Infinity], [documentId, Infinity]);
}
