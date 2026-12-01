'use client';

import { memo, useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from 'react';
import { EditorState, type Transaction } from '@codemirror/state';
import { indentUnit } from '@codemirror/language';
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection, highlightActiveLine, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxHighlighting, indentOnInput, bracketMatching } from '@codemirror/language';
import { markdownHighlightStyle } from './markdownHighlight';
import type { EditorProps } from '@/types/editor';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { toast } from 'sonner';
import { registerEditorInserter } from '@/lib/editor/editorBridge';
import { insertLocalImages, isImageFile } from '@/lib/images/insertImages';

export interface EditorRef {
  insertText: (before: string, after?: string) => void;
}

export const Editor = memo(forwardRef<EditorRef, EditorProps>(function Editor({ value, onChange }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const lastExternalValueRef = useRef(value);
  const t = useAppStrings();
  // The view is created once; the locale can't change without a remount.
  const placeholderRef = useRef(t.editor.placeholder);
  const labelRef = useRef(t.editor.label);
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
        keymap.of([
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

    return () => {
      unregister();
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
