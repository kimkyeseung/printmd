'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIsNarrow } from '@/hooks/useIsNarrow';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { diffDocuments, type DiffResult } from '@/lib/diff/engine';
import { diffRenderedHtml, type RenderedDiff } from '@/lib/diff/rendered';
import { foldRows } from '@/lib/diff/rows';
import { parseMarkdown } from '@/lib/markdown/parser';
import { sanitizeHtml } from '@/lib/markdown/sanitizer';
import { useDocumentsStore } from '@/stores/documentsStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import { useUIStore } from '@/stores/uiStore';
import type { CompareMode, CompareOptions, CompareSource, CompareTabState } from '@/types/history';
import { DiffStatsText } from '@/components/history/DiffStatsText';
import { closeCompare, orderSides } from '@/lib/history/actions';
import { ComparePicker } from './ComparePicker';
import { SplitDiffRows, UnifiedDiffRows, type DiffItem } from './DiffRows';
import { RenderedDiffView } from './RenderedDiffView';
import { SourcePicker } from './SourcePicker';
import { useCompareSource } from './useCompareSource';

/** A comparison tab: two sources, how to show them, and the differences. */
export function CompareView({ tabId }: { tabId: string }) {
  const compare = useTabsStore((s) => s.tabs.find((t) => t.id === tabId)?.compare);
  if (!compare) return null;
  return <CompareBody tabId={tabId} compare={compare} />;
}

function CompareBody({ tabId, compare }: { tabId: string; compare: CompareTabState }) {
  const strings = useHistoryStrings();
  const c = strings.compare;
  const left = useCompareSource(compare.left);
  const right = useCompareSource(compare.right);
  const narrow = useIsNarrow();
  // Side by side needs room; the other two fit a phone.
  const mode: CompareMode = narrow && compare.mode === 'split' ? 'unified' : compare.mode;
  const modes: CompareMode[] = narrow ? ['unified', 'rendered'] : ['split', 'unified', 'rendered'];
  const { options } = compare;
  const scrollRef = useRef<HTMLDivElement>(null);

  const update = useCallback(
    (patch: Partial<CompareTabState>) => useTabsStore.getState().updateCompareTab(tabId, patch),
    [tabId],
  );
  const setMode = (next: CompareMode) => {
    update({ mode: next });
    useUIStore.getState().setCompareDefaults({ mode: next });
  };
  const setOption = (patch: Partial<CompareOptions>) => {
    update({ options: { ...options, ...patch } });
    useUIStore.getState().setCompareDefaults({ options: patch });
  };

  // Two states of one document put the older one first.
  const setSide = (side: 'left' | 'right', source: CompareSource | null) => {
    update(side === 'left' ? orderSides(source, compare.right) : orderSides(compare.left, source));
  };
  const bothChosen = !!compare.left && !!compare.right;

  // A compared tab that was closed falls back to its document as saved.
  const tabs = useTabsStore((s) => s.tabs);
  const documents = useDocumentsStore((s) => s.documents);
  useEffect(() => {
    const fallback = (source: CompareSource | null): CompareSource | null | undefined => {
      if (source?.kind !== 'working' || tabs.some((t) => t.id === source.tabId)) return undefined;
      if (source.documentId && documents.some((d) => d.id === source.documentId)) {
        return { kind: 'document', documentId: source.documentId };
      }
      return undefined;
    };
    const nextLeft = fallback(compare.left);
    const nextRight = fallback(compare.right);
    if (nextLeft || nextRight) {
      useTabsStore.getState().updateCompareTab(tabId, {
        ...(nextLeft && { left: nextLeft }),
        ...(nextRight && { right: nextRight }),
      });
    }
  }, [tabs, documents, compare.left, compare.right, tabId]);

  // Version names (in the pickers and the tab title) need the lists read.
  useEffect(() => {
    for (const source of [compare.left, compare.right]) {
      const documentId = source?.kind === 'version' ? source.documentId : null;
      if (documentId && !useHistoryStore.getState().versions[documentId]) {
        useHistoryStore.getState().loadVersions(documentId).catch(() => {});
      }
    }
  }, [compare.left, compare.right]);

  const leftText = left.state === 'ready' ? left.text : null;
  const rightText = right.state === 'ready' ? right.text : null;
  const [result, setResult] = useState<DiffResult | null>(null);
  useEffect(() => {
    if (leftText === null || rightText === null) return;
    let live = true;
    const opts: CompareOptions = {
      collapse: false,
      granularity: options.granularity,
      ignoreWhitespace: options.ignoreWhitespace,
    };
    diffDocuments(leftText, rightText, opts).then(
      (r) => live && setResult(r),
      (error) => console.warn('Comparison failed', error),
    );
    return () => {
      live = false;
    };
  }, [leftText, rightText, options.granularity, options.ignoreWhitespace]);

  // The comparison as the documents look, worked out only while it's shown.
  const [rendered, setRendered] = useState<RenderedDiff | null>(null);
  useEffect(() => {
    if (mode !== 'rendered' || leftText === null || rightText === null) return;
    let live = true;
    diffRenderedHtml(
      sanitizeHtml(parseMarkdown(leftText)),
      sanitizeHtml(parseMarkdown(rightText)),
      { granularity: options.granularity, ignoreWhitespace: options.ignoreWhitespace },
      { added: c.srAdded, removed: c.srRemoved },
    ).then(
      (r) => live && setRendered(r),
      (error) => console.warn('Comparison failed', error),
    );
    return () => {
      live = false;
    };
  }, [mode, leftText, rightText, options.granularity, options.ignoreWhitespace, c.srAdded, c.srRemoved]);

  // Folds opened by the reader, for the current result only.
  const [expanded, setExpanded] = useState<{ result: DiffResult | null; starts: Set<number> }>({
    result: null,
    starts: new Set(),
  });
  const expandedStarts = expanded.result === result ? expanded.starts : null;
  const expand = useCallback(
    (start: number) =>
      setExpanded((prev) => {
        const starts = new Set(prev.result === result ? prev.starts : []);
        starts.add(start);
        return { result, starts };
      }),
    [result],
  );

  const items = useMemo<DiffItem[]>(() => {
    if (!result) return [];
    const indexOf = new Map(result.rows.map((row, i) => [row, i]));
    const display = options.collapse ? foldRows(result.rows) : result.rows;
    const out: DiffItem[] = [];
    for (const entry of display) {
      if (entry.kind === 'fold') {
        if (expandedStarts?.has(entry.start)) {
          for (let k = entry.start; k < entry.start + entry.count; k++) {
            out.push({ type: 'row', row: result.rows[k], index: k });
          }
        } else {
          out.push({ type: 'fold', start: entry.start, count: entry.count });
        }
      } else {
        out.push({ type: 'row', row: entry, index: indexOf.get(entry) ?? 0 });
      }
    }
    return out;
  }, [result, options.collapse, expandedStarts]);

  // Moving between changes: "3/7", ↑↓ buttons and Alt+↑/↓. The preview counts
  // its changes its own way, so the place is kept per result.
  const lineTotal = result?.changeStarts.length ?? 0;
  const navResult: DiffResult | RenderedDiff | null = mode === 'rendered' ? rendered : result;
  const total = mode === 'rendered' ? (rendered?.changes ?? 0) : lineTotal;
  const [changeIndex, setChangeIndex] = useState<{ result: DiffResult | RenderedDiff | null; index: number }>({
    result: null,
    index: -1,
  });
  const currentChange = navResult && changeIndex.result === navResult ? Math.min(changeIndex.index, total - 1) : -1;
  const currentRange = useMemo<[number, number] | null>(() => {
    if (!result || mode === 'rendered' || currentChange < 0) return null;
    const start = result.changeStarts[currentChange];
    let end = start;
    while (end < result.rows.length && result.rows[end].kind !== 'equal') end++;
    return [start, end];
  }, [result, mode, currentChange]);

  const goToChange = useCallback(
    (step: 1 | -1) => {
      if (!navResult || total === 0) return;
      const next = currentChange < 0 ? (step === 1 ? 0 : total - 1) : (currentChange + step + total) % total;
      setChangeIndex({ result: navResult, index: next });
      const selector =
        mode === 'rendered' || !result
          ? `[data-diff-change="${next}"]`
          : `[data-row="${result.changeStarts[next]}"]`;
      scrollRef.current?.querySelector(selector)?.scrollIntoView({ block: 'center' });
    },
    [navResult, result, mode, total, currentChange],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('select, input, textarea')) return;
      e.preventDefault();
      goToChange(e.key === 'ArrowDown' ? 1 : -1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToChange]);

  const words = { srAdded: c.srAdded, srRemoved: c.srRemoved, unchangedLines: c.unchangedLines };

  let body: React.ReactNode;
  const missingSide = left.state === 'missing' ? 'left' : right.state === 'missing' ? 'right' : null;
  if (left.state === 'empty' || right.state === 'empty') {
    body = <ComparePicker tabId={tabId} compare={compare} />;
  } else if (missingSide) {
    body = (
      <Message>
        <p>{c.missing}</p>
        <button
          type="button"
          onClick={() => update(missingSide === 'left' ? { left: null } : { right: null })}
          className="mt-3 rounded border border-[var(--ui-border)] px-3 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)]"
        >
          {c.repick}
        </button>
      </Message>
    );
  } else if (!result || left.state === 'loading' || right.state === 'loading') {
    body = <Message>{c.loading}</Message>;
  } else if (lineTotal === 0) {
    body = <Message>{c.identical}</Message>;
  } else if (mode === 'rendered') {
    if (!rendered) {
      body = <Message>{c.loading}</Message>;
    } else if (rendered.changes === 0) {
      body = (
        <Message>
          <p>{c.renderedSame}</p>
          <button
            type="button"
            onClick={() => setMode(narrow ? 'unified' : 'split')}
            className="mt-3 rounded border border-[var(--ui-border)] px-3 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)]"
          >
            {c.showSource}
          </button>
        </Message>
      );
    } else {
      body = <RenderedDiffView html={rendered.html} current={currentChange} />;
    }
  } else if (mode === 'split') {
    body = <SplitDiffRows items={items} current={currentRange} onExpand={expand} words={words} />;
  } else {
    body = <UnifiedDiffRows items={items} current={currentRange} onExpand={expand} words={words} />;
  }

  const ready = !!result && lineTotal > 0 && left.state === 'ready' && right.state === 'ready';
  const modeLabel = { split: c.split, unified: c.unified, rendered: c.rendered };

  return (
    <div className="flex h-full w-full flex-col" data-testid="compare-view">
      <div className="flex flex-col gap-2 border-b border-[var(--ui-border)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* The tab bar, with its close buttons, is there only on wide screens. */}
          <button
            type="button"
            onClick={() => closeCompare(tabId)}
            aria-label={c.close}
            title={c.close}
            className="-ml-1 rounded p-1 text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)] md:hidden"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <SourcePicker label={c.before} source={compare.left} onChange={(s) => setSide('left', s)} />
          <button
            type="button"
            onClick={() => update({ left: compare.right, right: compare.left })}
            aria-label={c.swap}
            title={c.swap}
            className="rounded p-1 text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4M16 17H4m0 0l4 4m-4-4l4-4" />
            </svg>
          </button>
          <SourcePicker label={c.after} source={compare.right} onChange={(s) => setSide('right', s)} />
        </div>
        {bothChosen && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <div className="flex rounded-md border border-[var(--ui-border)] p-0.5" role="group">
              {modes.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                  className={`rounded px-2 py-0.5 ${mode === m ? 'bg-[var(--ui-bg-hover)] font-medium' : 'hover:bg-[var(--ui-bg-hover)]'}`}
                >
                  {modeLabel[m]}
                </button>
              ))}
            </div>
            {/* The preview is the whole document: nothing folds there. */}
            {mode !== 'rendered' && (
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={options.collapse} onChange={(e) => setOption({ collapse: e.target.checked })} />
                {c.collapse}
              </label>
            )}
            <label className="flex items-center gap-1.5">
              {c.highlight}
              <select
                value={options.granularity}
                onChange={(e) => setOption({ granularity: e.target.value as CompareOptions['granularity'] })}
                className="rounded border border-[var(--ui-border)] bg-[var(--background)] px-1.5 py-0.5"
              >
                <option value="word">{c.word}</option>
                <option value="char">{c.char}</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={options.ignoreWhitespace}
                onChange={(e) => setOption({ ignoreWhitespace: e.target.checked })}
              />
              {c.ignoreWhitespace}
            </label>
            {ready && result && total > 0 && (
              <span className="ml-auto flex items-center gap-2">
                <DiffStatsText stats={result.stats} />
                <span className="text-[var(--ui-text-muted)]">·</span>
                <span className="tabular-nums" aria-live="polite">
                  {currentChange >= 0 ? `${currentChange + 1}/${total}` : `${total}`}
                </span>
                <button
                  type="button"
                  onClick={() => goToChange(-1)}
                  aria-label={`${c.previousChange} (Alt+↑)`}
                  title={`${c.previousChange} (Alt+↑)`}
                  className="rounded p-0.5 hover:bg-[var(--ui-bg-hover)]"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => goToChange(1)}
                  aria-label={`${c.nextChange} (Alt+↓)`}
                  title={`${c.nextChange} (Alt+↓)`}
                  className="rounded p-0.5 hover:bg-[var(--ui-bg-hover)]"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </span>
            )}
          </div>
        )}
        {ready && mode !== 'rendered' && result?.degraded && (
          <p className="text-xs text-[var(--ui-text-muted)]">{c.degraded}</p>
        )}
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
        {body}
      </div>
    </div>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center px-6 text-center text-sm text-[var(--ui-text-muted)]">
      <div>{children}</div>
    </div>
  );
}

export default CompareView;
