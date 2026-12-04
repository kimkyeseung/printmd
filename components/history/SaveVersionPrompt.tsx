'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { format } from '@/lib/i18n/appStrings';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { dismissPrompt, keepVersionFromPrompt } from '@/lib/history/actions';
import { useHistoryStore, type SavePrompt } from '@/stores/historyStore';
import { useTabsStore } from '@/stores/tabsStore';
import { DiffStatsText } from './DiffStatsText';
import { toastKeepFailed, toastKept } from './toasts';

function isMac(): boolean {
  return typeof navigator !== 'undefined' && /mac/i.test(navigator.platform);
}

/**
 * "Keep this as a new version too?", shown under the save button after
 * saving changes not kept as a version.
 *
 * It never takes focus: typing carries on in the editor, and editing again
 * closes it. Pressing save again keeps the version, so the keyboard alone
 * gets from "save" to "keep".
 */
export function SaveVersionPrompt() {
  const h = useHistoryStrings().history;
  const prompt = useHistoryStore((s) => s.prompt);
  const question = prompt?.baseSeq === null ? h.promptQuestionFirst : h.promptQuestion;

  return (
    <>
      {/* Read out when it opens, since focus stays in the editor. */}
      <div className="sr-only" aria-live="polite">
        {prompt ? `${h.saved}. ${question}` : ''}
      </div>
      {/* Keyed so a prompt for another tab starts with an empty name. */}
      {prompt && <PromptCard key={prompt.tabId} prompt={prompt} question={question} />}
    </>
  );
}

function PromptCard({ prompt, question }: { prompt: SavePrompt; question: string }) {
  const strings = useHistoryStrings();
  const h = strings.history;
  const [label, setLabel] = useState('');
  const [remember, setRemember] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const titleId = useId();

  const keepVersion = () => {
    if (busy.current) return;
    busy.current = true;
    const opts = { label, remember };
    keepVersionFromPrompt(opts)
      .then(
        (version) => {
          if (version) toastKept(strings, version.seq, { settingChanged: opts.remember });
        },
        (error) => toastKeepFailed(strings, error),
      )
      .finally(() => {
        busy.current = false;
      });
  };
  // The shortcut listener below calls the latest one, with what's typed now.
  const keep = useRef(keepVersion);
  useLayoutEffect(() => {
    keep.current = keepVersion;
  });

  const skip = () => {
    dismissPrompt({ remember });
    if (remember) toast.info(h.settingChanged);
  };

  // Close when the tab's text moves on from what was saved, the tab closes,
  // or another tab comes to the front.
  useEffect(() => {
    const check = () => {
      const { tabs, activeTabId } = useTabsStore.getState();
      const tab = tabs.find((t) => t.id === prompt.tabId);
      if (!tab || activeTabId !== prompt.tabId || tab.content !== prompt.content) {
        useHistoryStore.getState().setPrompt(null);
      }
    };
    check();
    return useTabsStore.subscribe(check);
  }, [prompt]);

  // Save again (⌘S / Ctrl+S) keeps the version. Caught before the app-wide
  // shortcut, which would only save the same text again.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = isMac() ? e.metaKey : e.ctrlKey;
      if (!mod || e.shiftKey || e.altKey || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      e.stopPropagation();
      keep.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  // A click anywhere else closes it, like a menu.
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) dismissPrompt();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-testid="save-version-prompt"
      className="fixed inset-x-2 bottom-16 z-50 rounded-lg border border-[var(--ui-border)] bg-[var(--background)] p-3 text-sm shadow-lg md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-full md:mt-2 md:w-80"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          dismissPrompt();
        }
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]">
          <svg className="h-3.5 w-3.5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
          {h.saved}
        </span>
        <button
          type="button"
          onClick={() => dismissPrompt()}
          className="rounded p-1 text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
          aria-label={h.close}
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-2">
        <h2 id={titleId} className="font-medium">{question}</h2>
        <span className="shrink-0 text-xs text-[var(--ui-text-muted)]">
          {prompt.baseSeq === null ? (
            h.noVersionsYet
          ) : (
            <>
              {format(h.sinceVersion, { seq: String(prompt.baseSeq) })}
              {prompt.stats && <> <DiffStatsText stats={prompt.stats} /></>}
            </>
          )}
        </span>
      </div>

      <input
        type="text"
        value={label}
        maxLength={60}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            keepVersion();
          }
        }}
        placeholder={h.labelPlaceholder}
        aria-label={h.labelPlaceholder}
        className="mt-2 w-full rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm focus:border-[var(--printmd-link-color,#2563eb)] focus:outline-none"
      />

      <label className="mt-2 flex items-center gap-2 text-xs text-[var(--ui-text-muted)]">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        {h.remember}
      </label>

      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={skip}
          className="rounded border border-[var(--ui-border)] px-3 py-1.5 text-xs hover:bg-[var(--ui-bg-hover)]"
        >
          {h.skip}
        </button>
        <button
          type="button"
          onClick={keepVersion}
          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
        >
          {h.keep}
        </button>
      </div>

      <p className="mt-2 hidden text-[11px] text-[var(--ui-text-muted)] md:block">
        {format(h.saveAgainHint, { key: isMac() ? '⌘S' : 'Ctrl+S' })}
      </p>
    </div>
  );
}

export default SaveVersionPrompt;
