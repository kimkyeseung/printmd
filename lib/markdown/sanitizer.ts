import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr',
  'ul', 'ol', 'li',
  'blockquote', 'pre', 'code',
  'a', 'img',
  'strong', 'em', 'del', 's', 'u',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'div', 'span',
  'sup', 'sub',
  'input', // for checkboxes
  // Markdown extensions (lib/markdown/extensions.ts) and common inline HTML
  'mark', 'kbd', 'ins', 'abbr', 'small',
  'section', 'nav', // footnotes, [TOC]
  'dl', 'dt', 'dd',
  'details', 'summary',
  // KaTeX's MathML output
  'math', 'mrow', 'mi', 'mo', 'mn', 'ms', 'mtext', 'mspace', 'msup', 'msub', 'msubsup',
  'mfrac', 'msqrt', 'mroot', 'mover', 'munder', 'munderover', 'mtable', 'mtr', 'mtd',
  'mstyle', 'mpadded', 'mphantom', 'menclose', 'merror',
];

const ALLOWED_ATTR = [
  'href', 'src', 'alt', 'title',
  'class', 'id',
  'target', 'rel',
  'type', 'checked', 'disabled', // for checkboxes
  'width', 'height',
  'start', // ordered lists that don't begin at 1
  'open', // <details>
  // MathML
  'display', 'mathvariant', 'stretchy', 'fence', 'separator', 'lspace', 'rspace',
  'accent', 'accentunder', 'columnalign', 'rowspacing', 'columnspacing', 'columnlines',
  'rowlines', 'frame', 'linethickness', 'scriptlevel', 'displaystyle', 'minsize',
  'maxsize', 'movablelimits', 'notation', 'symmetric', 'largeop', 'depth', 'voffset',
];

export function sanitizeHtml(html: string): string {
  if (typeof window === 'undefined') {
    // Server-side: return as-is (will be sanitized on client)
    return html;
  }

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    // data-local-image: an image stored in this browser (lib/images/localImages.ts).
    ADD_ATTR: ['data-line', 'data-line-end', 'data-local-image'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'form', 'object', 'embed'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });
}

export function createSafeHtml(markdown: string, parser: (md: string) => string): string {
  const html = parser(markdown);
  return sanitizeHtml(html);
}
