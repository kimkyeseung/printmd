'use client';

import { memo, useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from 'react';
import { EditorState, type Transaction } from '@codemirror/state';
import { indentUnit } from '@codemirror/language';
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection, highlightActiveLine, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { search, searchKeymap } from '@codemirror/search';
import { syntaxHighlighting, indentOnInput, bracketMatching } from '@codemirror/language';
import { markdownHighlightStyle } from './markdownHighlight';
import type { EditorProps } from '@/types/editor';
import type { RevealOptions, SourceSpot } from '@/lib/editor/editorBridge';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { toast } from 'sonner';
import { hasPendingReveal, onRevealRequest, registerEditorInserter, registerEditorRevealer, takeReveal } from '@/lib/editor/editorBridge';
import { findAllButton } from './findAllButton';
import { jumpFlashEffect, jumpFlashField, JUMP_FLASH_MS } from './jumpFlash';
import { insertLocalImages, isImageFile } from '@/lib/images/insertImages';

export interface EditorRef {
  insertText: (before: string, after?: string) => void;
}

export const Editor = memo(forwardRef<EditorRef, EditorProps>(function Editor({ value, onChange }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const lastExternalValueRef = useRef(value);
  const takePendingRevealRef = useRef<() => void>(() => {});
  const t = useAppStrings();
  // The view is created once; the locale can't change without a remount.
  const placeholderRef = useRef(t.editor.placeholder);
  const labelRef = useRef(t.editor.label);
  const searchPhrasesRef = useRef(t.editor.search);
  const findAllLabelRef = useRef(t.search.findAll);
  const imageErrorRef = useRef(t.toast.imageSaveFailed);
  useEffect(() => {
    imageErrorRef.current = t.toast.imageSaveFailed;
  }, [t]);

  // Keep onChange ref updated
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!containerRef.current) return;

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const newValue = update.state.doc.toString();
        lastExternalValueRef.current = newValue;
        onChangeRef.current(newValue);
      }
    });

    // Auto-convert `[ ] ` or `[x] ` at line start to `- [ ] ` or `- [x] `
    const checkboxTransactionFilter = EditorState.transactionFilter.of((tr: Transaction) => {
      if (!tr.docChanged) return tr;
      const changes: { from: number; to: number; insert: string }[] = [];
      tr.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
        const insertedText = inserted.toString();
        // Only trigger on single-char inserts (typing space after `[ ]` or `[x]`)
        if (insertedText !== ' ') return;
        const doc = tr.newDoc;
        const pos = fromA + 1; // position after inserted space
        const lineObj = doc.lineAt(pos);
        const lineText = lineObj.text;
        // Check if line now starts with `[ ] ` or `[x] ` (without `- ` prefix)
        const match = lineText.match(/^(\s*)\[( |x|X)\] $/);
        if (match && !lineText.match(/^(\s*)- \[/)) {
          const indent = match[1];
          const check = match[2];
          changes.push({
            from: lineObj.from,
            to: lineObj.from + lineText.length,
            insert: `${indent}- [${check}] `,
          });
        }
      });
      if (changes.length > 0) {
        return [tr, { changes, sequential: true }];
      }
      return tr;
    });

    // Rich pastes (an answer copied out of ChatGPT, Claude or Gemini) arrive
    // as HTML whose plain-text twin has lost the Markdown structure. Convert
    // the HTML instead; the converter loads only when such a paste happens.
    // Pasted images (a screenshot, an image copied from a page) are stored in
    // this browser and inserted as a reference. Checked before the rich-text
    // paste below: copying an image from a page also puts an <img> in text/html.
    const imagePaste = EditorView.domEventHandlers({
      paste(event) {
        const files = [...(event.clipboardData?.files ?? [])].filter(isImageFile);
        if (files.length === 0) return false;
        event.preventDefault();
        void insertLocalImages(files, () => toast.error(imageErrorRef.current));
        return true;
      },
    });

    const richPaste = EditorView.domEventHandlers({
      paste(event, view) {
        const html = event.clipboardData?.getData('text/html') ?? '';
        const plain = event.clipboardData?.getData('text/plain') ?? '';
        if (!html) return false;
        event.preventDefault();
        void import('@/lib/editor/htmlPaste').then(({ shouldConvertHtml, htmlToMarkdown }) => {
          const text = shouldConvertHtml(html, plain) ? htmlToMarkdown(html) : plain;
          view.dispatch(view.state.replaceSelection(text), {
            scrollIntoView: true,
            userEvent: 'input.paste',
          });
        });
        return true;
      },
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        drawSelection(),
        indentUnit.of('    '),
        indentOnInput(),
        bracketMatching(),
        highlightActiveLine(),
        syntaxHighlighting(markdownHighlightStyle),
        // GFM, like the preview: strikethrough, tables, task lists.
        markdown({ base: markdownLanguage }),
        // Ctrl/⌘+F searches the whole document: the browser's own find can't,
        // since the editor only renders the lines in view.
        search({ top: true }),
        EditorState.phrases.of(searchPhrasesRef.current),
        findAllButton(findAllLabelRef.current),
        jumpFlashField,
        keymap.of([
          ...searchKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        updateListener,
        checkboxTransactionFilter,
        imagePaste,
        richPaste,
        EditorView.lineWrapping,
        // The contenteditable is a textbox with no visible label.
        EditorView.contentAttributes.of({ 'aria-label': labelRef.current }),
        placeholder(placeholderRef.current),
        EditorView.theme({
          '&': {
            height: '100%',
            fontSize: '14px',
          },
          '.cm-scroller': {
            fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
            overflow: 'auto',
          },
          '.cm-content': {
            padding: '16px 0',
          },
          '.cm-line': {
            padding: '0 16px',
          },
          '.cm-gutters': {
            backgroundColor: 'transparent',
            border: 'none',
            color: 'var(--ui-text-muted)',
          },
          '.cm-activeLineGutter': {
            backgroundColor: 'transparent',
          },
          '.cm-activeLine': {
            backgroundColor: 'var(--cm-active-line)',
          },
          '.cm-placeholder': {
            color: 'var(--ui-text-muted)',
          },
          '&.cm-focused .cm-cursor': {
            borderLeftColor: 'var(--foreground)',
          },
          '&.cm-focused .cm-selectionBackground, ::selection': {
            backgroundColor: 'rgba(0, 102, 204, 0.2)',
          },
          // Search panel, in the app's colors rather than CodeMirror's grey.
          '.cm-panels': {
            backgroundColor: 'var(--ui-bg-secondary)',
            color: 'var(--foreground)',
          },
          '.cm-panels.cm-panels-top': {
            borderBottom: '1px solid var(--ui-border)',
          },
          '.cm-panel.cm-search': {
            padding: '6px 32px 6px 12px',
            fontSize: '13px',
          },
          '.cm-panel.cm-search label': {
            fontSize: '13px',
          },
          '.cm-textfield': {
            backgroundColor: 'var(--background)',
            color: 'var(--foreground)',
            border: '1px solid var(--ui-border)',
            borderRadius: '4px',
            padding: '3px 6px',
            fontSize: '13px',
          },
          '.cm-textfield:focus': {
            outline: '2px solid rgba(0, 102, 204, 0.5)',
            outlineOffset: '-1px',
          },
          '.cm-button': {
            backgroundImage: 'none',
            backgroundColor: 'var(--background)',
            color: 'var(--foreground)',
            border: '1px solid var(--ui-border)',
            borderRadius: '4px',
            padding: '3px 8px',
            fontSize: '13px',
          },
          '.cm-button:hover': {
            backgroundColor: 'var(--ui-bg-hover)',
          },
          '.cm-panel.cm-search [name=close]': {
            color: 'var(--ui-text-muted)',
            fontSize: '18px',
            top: '4px',
            right: '8px',
          },
          '.cm-searchMatch': {
            backgroundColor: 'rgba(255, 196, 0, 0.3)',
            outline: '1px solid rgba(255, 160, 0, 0.6)',
          },
          '.cm-searchMatch.cm-searchMatch-selected': {
            backgroundColor: 'rgba(255, 140, 0, 0.5)',
          },
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });

    viewRef.current = view;

    // Images dropped on the page or added from the toolbar land here, as
    // their own block at the cursor.
    const unregister = registerEditorInserter((text) => {
      const { from, to } = view.state.selection.main;
      const line = view.state.doc.lineAt(from);
      const before = from > line.from ? '\n\n' : '';
      const insert = `${before}${text}\n`;
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + insert.length },
        scrollIntoView: true,
        userEvent: 'input.paste',
      });
      view.focus();
    });

    // Double-clicking the preview lands here: select the spot, bring it to
    // the middle of the editor and flash its line.
    let flashTimer: ReturnType<typeof setTimeout> | undefined;
    const reveal = ({ line, column, length }: SourceSpot, options?: RevealOptions) => {
      const doc = view.state.doc;
      const target = doc.line(Math.min(Math.max(line + 1, 1), doc.lines));
      const from = Math.min(target.from + column, target.to);
      const to = Math.min(from + length, target.to);
      view.dispatch({
        selection: { anchor: from, head: to },
        effects: [
          EditorView.scrollIntoView(from, { y: 'center' }),
          jumpFlashEffect.of(target.from),
        ],
      });
      if (options?.focus !== false) view.focus();
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => view.dispatch({ effects: jumpFlashEffect.of(null) }), JUMP_FLASH_MS);
    };
    const unregisterRevealer = registerEditorRevealer(reveal);

    // A find result opened in this text (or in a tab about to be shown here).
    takePendingRevealRef.current = () => {
      if (!hasPendingReveal()) return;
      const pending = takeReveal(view.state.doc.toString());
      if (pending) reveal(pending.spot, pending.options);
    };
    const unsubscribeReveal = onRevealRequest(() => takePendingRevealRef.current());
    takePendingRevealRef.current();

    return () => {
      clearTimeout(flashTimer);
      unregister();
      unregisterRevealer();
      unsubscribeReveal();
      takePendingRevealRef.current = () => {};
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Update editor content when value changes externally
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    // Skip if value came from user typing (avoids O(n) doc.toString())
    if (lastExternalValueRef.current === value) return;
    lastExternalValueRef.current = value;

    const currentValue = view.state.doc.toString();
    if (currentValue !== value) {
      view.dispatch({
        changes: {
          from: 0,
          to: currentValue.length,
          insert: value,
        },
      });
    }
    takePendingRevealRef.current();
  }, [value]);

  const insertText = useCallback((before: string, after: string = '') => {
    const view = viewRef.current;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    const selectedText = view.state.sliceDoc(from, to);
    const newText = `${before}${selectedText}${after}`;

    view.dispatch({
      changes: { from, to, insert: newText },
      selection: {
        anchor: from + before.length,
        head: from + before.length + selectedText.length,
      },
    });
    view.focus();
  }, []);

  useImperativeHandle(ref, () => ({
    insertText,
  }), [insertText]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full overflow-hidden"
    />
  );
}));

export default Editor;
