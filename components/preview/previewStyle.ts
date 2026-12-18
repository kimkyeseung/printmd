import type { CSSProperties } from 'react';
import type { GlobalStyles } from '@/types/style';

/** The document's styles as CSS variables, for the box a rendered document sits in. */
export function previewCssVariables(styles: GlobalStyles): CSSProperties {
  return {
    '--preview-font-size': `${styles.fontSize}px`,
    '--preview-font-family': styles.fontFamily,
    '--preview-text-color': styles.textColor,
    '--preview-bg-color': styles.backgroundColor,
    '--preview-line-height': styles.lineHeight,
    '--preview-link-color': styles.linkColor,
    '--preview-code-bg': styles.codeBackground,
    '--preview-max-width': `${styles.maxWidth}px`,
    '--preview-padding-top': `${styles.padding.top}px`,
    '--preview-padding-right': `${styles.padding.right}px`,
    '--preview-padding-bottom': `${styles.padding.bottom}px`,
    '--preview-padding-left': `${styles.padding.left}px`,
  } as CSSProperties;
}

/** The rendered document's own box: its width, margins and text. */
export function previewArticleStyle(styles: GlobalStyles, maxWidth: number = styles.maxWidth): CSSProperties {
  return {
    maxWidth,
    margin: '0 auto',
    padding: `${styles.padding.top}px ${styles.padding.right}px ${styles.padding.bottom}px ${styles.padding.left}px`,
    fontFamily: styles.fontFamily,
    fontSize: styles.fontSize,
    lineHeight: styles.lineHeight,
    color: styles.textColor,
  };
}
