'use client';

import { memo, useEffect, useMemo, useRef } from 'react';
import { ContentStyles } from '@/components/preview/ContentStyles';
import { previewArticleStyle, previewCssVariables } from '@/components/preview/previewStyle';
import { useLocalImageHtml } from '@/hooks/useLocalImages';
import { useMermaidHtml } from '@/hooks/useMermaid';
import { fitWideCode } from '@/lib/print/printDocument';
import { useStyleStore } from '@/stores';

interface RenderedDiffViewProps {
  /** The "after" document with the changes marked (lib/diff/rendered.ts). */
  html: string;
  /** The change being looked at, or -1. */
  current: number;
}

/**
 * The comparison as the document looks: rendered with the document's styles,
 * added text underlined in green and removed text struck out in red. It can
 * only be read: checkboxes don't tick and links to other documents don't open.
 */
export const RenderedDiffView = memo(function RenderedDiffView({ html, current }: RenderedDiffViewProps) {
  const styles = useStyleStore((state) => state.globalStyles);
  const articleRef = useRef<HTMLElement>(null);
  const cssVariables = useMemo(() => previewCssVariables(styles), [styles]);

  // With images stored in this browser and Mermaid diagrams filled in once ready.
  const displayHtml = useMermaidHtml(useLocalImageHtml(html));

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    article.innerHTML = displayHtml;
    fitWideCode(article);
  }, [displayHtml]);

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    for (const el of article.querySelectorAll('.diff-current')) el.classList.remove('diff-current');
    if (current < 0) return;
    for (const el of article.querySelectorAll(`[data-diff-change="${current}"]`)) el.classList.add('diff-current');
  }, [current, displayHtml]);

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (target?.matches('input[type="checkbox"]')) {
        e.preventDefault();
        return;
      }
      const anchor = target?.closest('a[href]');
      if (!anchor || !article.contains(anchor)) return;
      const href = anchor.getAttribute('href') ?? '';
      if (/^https?:\/\//i.test(href)) return;
      // Headings and footnotes in this document; nothing else leaves the comparison.
      e.preventDefault();
      if (href.startsWith('#')) {
        const id = decodeURIComponent(href.slice(1));
        article.querySelector(`[id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' });
      }
    };
    article.addEventListener('click', onClick);
    return () => article.removeEventListener('click', onClick);
  }, []);

  return (
    <div
      className="preview-container diff-rendered min-h-full"
      style={{ backgroundColor: styles.backgroundColor, ...cssVariables }}
      data-testid="rendered-diff"
    >
      <ContentStyles styles={styles} />
      <article ref={articleRef} className="preview-content" style={previewArticleStyle(styles)} />
    </div>
  );
});
