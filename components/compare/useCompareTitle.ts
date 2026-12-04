'use client';

import { useAppStrings } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { compareTabTitle, sourceName, type SourceWords } from '@/lib/compare/sourceName';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import type { CompareSource, CompareTabState } from '@/types/history';

function useSourceWords(): SourceWords {
  const c = useHistoryStrings().compare;
  const untitled = useAppStrings().tabs.untitled;
  return { working: c.working, saved: c.saved, choose: c.choose, untitled };
}

/** "Report v3 ↔ Report (editing)" for a comparison tab; null for any other tab. */
export function useCompareTitle(compare: CompareTabState | undefined): string | null {
  const words = useSourceWords();
  // Other tabs select null, so they don't re-render when these stores change.
  const tabs = useTabsStore((s) => (compare ? s.tabs : null));
  const documents = useDocumentsStore((s) => (compare ? s.documents : null));
  const versions = useHistoryStore((s) => (compare ? s.versions : null));
  if (!compare || !tabs || !documents || !versions) return null;
  return compareTabTitle(compare, { tabs, documents, versions }, words);
}

/** One side's name, for the comparison's own toolbar. */
export function useSourceName(source: CompareSource | null): string {
  const words = useSourceWords();
  const tabs = useTabsStore((s) => s.tabs);
  const documents = useDocumentsStore((s) => s.documents);
  const versions = useHistoryStore((s) => s.versions);
  return sourceName(source, { tabs, documents, versions }, words);
}
