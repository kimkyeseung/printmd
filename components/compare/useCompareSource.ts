'use client';

import { useEffect, useState } from 'react';
import { getVersionContent } from '@/lib/history/versions';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useTabsStore } from '@/stores/tabsStore';
import type { CompareSource } from '@/types/history';

export type SourceText =
  | { state: 'empty' }
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'ready'; text: string };

/** Edits to a tab being compared are followed once typing pauses this long. */
const WORKING_DEBOUNCE_MS = 300;

/**
 * `value`, updated only after it has stayed the same for `ms`. A new `key`
 * (another tab) shows its value at once.
 */
function useDebounced<T>(value: T, key: string | null, ms: number): T {
  const [settled, setSettled] = useState({ key, value });
  useEffect(() => {
    if (settled.key === key && Object.is(settled.value, value)) return;
    const timer = setTimeout(() => setSettled({ key, value }), ms);
    return () => clearTimeout(timer);
  }, [key, value, settled, ms]);
  return settled.key === key ? settled.value : value;
}

/**
 * The text of one side of a comparison. A tab's text follows its edits, a
 * saved document follows saves, and a version never changes.
 */
export function useCompareSource(source: CompareSource | null): SourceText {
  const working = useTabsStore((s) =>
    source?.kind === 'working' ? s.tabs.find((t) => t.id === source.tabId)?.content : undefined,
  );
  const saved = useDocumentsStore((s) =>
    source?.kind === 'document' ? s.documents.find((d) => d.id === source.documentId)?.content : undefined,
  );
  const debouncedWorking = useDebounced(working, source?.kind === 'working' ? source.tabId : null, WORKING_DEBOUNCE_MS);

  const versionId = source?.kind === 'version' ? source.versionId : null;
  const [version, setVersion] = useState<{ id: string; text: string | null } | null>(null);
  useEffect(() => {
    if (!versionId) return;
    let live = true;
    getVersionContent(versionId).then(
      (text) => live && setVersion({ id: versionId, text: text ?? null }),
      () => live && setVersion({ id: versionId, text: null }),
    );
    return () => {
      live = false;
    };
  }, [versionId]);

  if (!source) return { state: 'empty' };
  switch (source.kind) {
    case 'working':
      if (working === undefined) return { state: 'missing' };
      // The first text shows at once; later edits wait for a pause.
      return { state: 'ready', text: debouncedWorking ?? working };
    case 'document':
      return saved === undefined ? { state: 'missing' } : { state: 'ready', text: saved };
    case 'version':
      if (version?.id !== source.versionId) return { state: 'loading' };
      return version.text === null ? { state: 'missing' } : { state: 'ready', text: version.text };
  }
}
