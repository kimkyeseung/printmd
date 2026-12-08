'use client';

import { useRef, useState } from 'react';
import { useFileOpener } from '@/hooks/useFileOpener';
import { DEFAULT_TAB_TITLE } from '@/lib/editor/tabTitle';
import { fileTitle, OPENABLE_FILE_TYPES, readFile } from '@/lib/file';
import { fillCompareSideWithText } from '@/lib/history/actions';
import { useHistoryStrings } from '@/lib/i18n/historyStrings';
import { extractTitle } from '@/lib/print/headerFooter';

const rowClass =
  'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--ui-bg-hover)] focus-visible:bg-[var(--ui-bg-hover)] focus-visible:outline-none';

/**
 * The last part of the comparison picker: something that isn't open or saved
 * yet, from a file or pasted. It opens in a tab of its own, so it can be kept.
 */
export function OutsideSources({ tabId }: { tabId: string }) {
  const c = useHistoryStrings().compare;
  const { reportFileError } = useFileOpener();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState('');

  const openFile = async (file: File) => {
    try {
      const info = await readFile(file);
      // A printmd file's styles are left alone: they'd change every document's look.
      fillCompareSideWithText(tabId, { content: info.content, title: info.title ?? fileTitle(info.name) });
    } catch (error) {
      reportFileError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const comparePasted = () => {
    if (!text.trim()) return;
    // Named after its first heading, as a new draft is; without one, after where it came from.
    const title = extractTitle(text, '') ? DEFAULT_TAB_TITLE : c.pastedTitle;
    // Pasted text exists nowhere else, so its tab starts unsaved.
    if (fillCompareSideWithText(tabId, { content: text, title, unsaved: true })) {
      setText('');
      setPasting(false);
    }
  };

  return (
    <section className="mt-6">
      <h3 className="mb-1 px-3 text-xs font-medium text-[var(--ui-text-muted)]">{c.fromElsewhere}</h3>
      <ul>
        <li>
          <button type="button" onClick={() => fileRef.current?.click()} className={rowClass}>
            <OutsideIcon d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
            <span className="min-w-0 flex-1 truncate">{c.openFile}</span>
          </button>
        </li>
        <li>
          {pasting ? (
            <div className="px-3 py-2">
              <textarea
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    comparePasted();
                  } else if (e.key === 'Escape') {
                    setPasting(false);
                  }
                }}
                rows={6}
                placeholder={c.pastePlaceholder}
                aria-label={c.pasteText}
                className="w-full resize-y rounded-md border border-[var(--ui-border)] bg-[var(--background)] px-3 py-2 font-mono text-xs focus:border-[var(--printmd-link-color,#2563eb)] focus:outline-none"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasting(false)}
                  className="rounded px-2.5 py-1 text-xs text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)]"
                >
                  {c.cancel}
                </button>
                <button
                  type="button"
                  onClick={comparePasted}
                  disabled={!text.trim()}
                  className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {c.pasteCompare}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setPasting(true)} className={rowClass}>
              <OutsideIcon d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              <span className="min-w-0 flex-1 truncate">{c.pasteText}</span>
            </button>
          )}
        </li>
      </ul>
      <input
        ref={fileRef}
        type="file"
        accept={OPENABLE_FILE_TYPES}
        className="hidden"
        aria-label={c.openFile}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void openFile(file);
        }}
      />
    </section>
  );
}

function OutsideIcon({ d }: { d: string }) {
  return (
    <svg className="h-4 w-4 shrink-0 text-[var(--ui-text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
    </svg>
  );
}
