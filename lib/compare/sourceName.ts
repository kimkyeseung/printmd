/**
 * Names for the two sides of a comparison, and the comparison tab's title
 * built from them ("Report v3 ↔ Report (editing)").
 */

import type { Document } from '@/stores/documentsStore';
import type { Tab } from '@/types/editor';
import type { CompareSource, CompareTabState, VersionMeta } from '@/types/history';
import { tabDisplayTitle } from '@/lib/editor/tabTitle';

export interface SourceContext {
  tabs: Pick<Tab, 'id' | 'title' | 'content' | 'documentId'>[];
  documents: Pick<Document, 'id' | 'name'>[];
  /** documentId → versions, where already read. */
  versions: Record<string, VersionMeta[] | undefined>;
}

export interface SourceWords {
  working: string;
  saved: string;
  choose: string;
  untitled: string;
}

export function sourceName(source: CompareSource | null, ctx: SourceContext, words: SourceWords): string {
  if (!source) return words.choose;
  if (source.kind === 'working') {
    const tab = ctx.tabs.find((t) => t.id === source.tabId);
    const documentId = tab?.documentId ?? source.documentId;
    const doc = documentId ? ctx.documents.find((d) => d.id === documentId) : undefined;
    if (doc) return `${doc.name} (${words.working})`;
    return (tab && tabDisplayTitle(tab)) || words.untitled;
  }
  const doc = ctx.documents.find((d) => d.id === source.documentId);
  const name = doc?.name ?? words.untitled;
  if (source.kind === 'document') return `${name} (${words.saved})`;
  const version = ctx.versions[source.documentId]?.find((v) => v.id === source.versionId);
  if (!version) return name;
  return version.label ? `${name} v${version.seq} ${version.label}` : `${name} v${version.seq}`;
}

export function compareTabTitle(compare: CompareTabState, ctx: SourceContext, words: SourceWords): string {
  return `${sourceName(compare.left, ctx, words)} ↔ ${sourceName(compare.right, ctx, words)}`;
}
