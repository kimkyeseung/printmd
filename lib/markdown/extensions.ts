/**
 * Widely used Markdown extensions beyond CommonMark + GFM, each in the form
 * the popular tools already use so documents move between them unchanged:
 *
 *   H~2~O, x^2^          subscript / superscript (Pandoc, Typora, markdown-it-sub/sup)
 *   $x^2$, $$…$$, ```math  math (GitHub, Obsidian, Typora, Pandoc), rendered with KaTeX
 *   ```mermaid           diagrams (GitHub, GitLab, Obsidian, Notion); drawn in the
 *                        browser by hooks/useMermaid.ts
 *   :::tip Title … :::   admonitions (Docusaurus, VitePress, VuePress), drawn
 *                        exactly like GitHub's > [!TIP] alerts
 *   :::details Summary   collapsible block (VitePress)
 *   [TOC] / [[toc]]      table of contents (Typora, markdown-it-toc)
 *   page breaks          <div style="page-break-after: always"></div>,
 *                        <!-- pagebreak -->, \newpage (Pandoc): a line of its own
 *                        that starts a new page in the PDF
 *   heading ids          `## Install` gets id="install" as on GitHub, so
 *                        [link](#install) jumps to it
 *
 * Footnotes, ==highlight==, definition lists and :emoji: come from the
 * markdown-it plugins registered in parser.ts.
 */
import type MarkdownIt from 'markdown-it';
import type StateInline from 'markdown-it/lib/rules_inline/state_inline.mjs';
import type StateBlock from 'markdown-it/lib/rules_block/state_block.mjs';
import type StateCore from 'markdown-it/lib/rules_core/state_core.mjs';
import type Token from 'markdown-it/lib/token.mjs';
import container from 'markdown-it-container';
import katex from 'katex';
import { layoutMathTables, tightenBars } from './mathLayout';
import { wrapMathml } from './mathWrap';
import { infoWraps } from './codeLanguages';
import type { AlertType } from './alertTypes';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const lineAttrs = (token: Token) =>
  token.map ? ` data-line="${token.map[0]}" data-line-end="${token.map[1]}"` : '';

const isSpace = (ch: string) => /\s/.test(ch);

// --- Subscript / superscript -------------------------------------------------

/**
 * `H~2~O` and `x^2^`: the text between the markers can't hold spaces (escape
 * them as `\ `), as in Pandoc. `~~strike~~` is untouched: the strikethrough
 * rule takes double tildes first. A tilde right after a digit is left alone so
 * ranges like `1~3, 4~6` stay text.
 */
function scriptRule(marker: '~' | '^', tag: 'sub' | 'sup') {
  return (state: StateInline, silent: boolean): boolean => {
    const { src, posMax } = state;
    const start = state.pos;
    if (src[start] !== marker || start + 2 > posMax) return false;
    const next = src[start + 1];
    if (next === marker || isSpace(next)) return false;
    // ^[inline footnote]
    if (marker === '^' && next === '[') return false;
    if (marker === '~' && start > 0 && /[\d~]/.test(src[start - 1])) return false;

    let pos = start + 1;
    let found = false;
    while (pos < posMax) {
      const ch = src[pos];
      if (ch === marker) {
        found = true;
        break;
      }
      if (isSpace(ch)) return false;
      pos += ch === '\\' ? 2 : 1;
    }
    if (!found || pos === start + 1) return false;
    if (marker === '~' && src[pos + 1] === '~') return false;

    if (!silent) {
      const content = src.slice(start + 1, pos).replace(/\\([ \\!"#$%&'()*+,./:;<=>?@[\]^_`{|}~-])/g, '$1');
      state.push(`${tag}_open`, tag, 1).markup = marker;
      state.push('text', '', 0).content = content;
      state.push(`${tag}_close`, tag, -1).markup = marker;
    }
    state.pos = pos + 1;
    return true;
  };
}

// --- Math --------------------------------------------------------------------

/**
 * KaTeX's MathML output: browsers lay it out natively (no fonts or stylesheet
 * to ship into the print iframe). The TeX source annotation is dropped, since
 * the sanitizer would keep its text and show it next to the formula. Table
 * columns and delimiter bars get the layout Chromium leaves out
 * (mathLayout.ts), and long formulas are split so they wrap at their
 * operators (mathWrap.ts).
 */
export function renderTex(tex: string, displayMode: boolean): string {
  try {
    const mathml = katex
      .renderToString(tex, { displayMode, output: 'mathml', throwOnError: false, strict: 'ignore' })
      .replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '')
      .replace(/<\/?semantics>/g, '');
    return wrapMathml(tightenBars(layoutMathTables(mathml)), displayMode);
  } catch {
    return `<code class="katex-error">${escapeHtml(tex)}</code>`;
  }
}

/**
 * `$x$` inline and `$$x$$` (display) inside a paragraph. Like Pandoc, the
 * opening `$` must be followed by a non-space and the closing one preceded by
 * a non-space and not followed by a digit, so prices ("$5 or $10") stay text.
 * `\$` is a literal dollar sign.
 */
function mathInline(state: StateInline, silent: boolean): boolean {
  const { src, posMax } = state;
  const start = state.pos;
  if (src[start] !== '$') return false;

  if (src[start + 1] === '$') {
    const end = src.indexOf('$$', start + 2);
    if (end === -1 || end > posMax - 2 || !src.slice(start + 2, end).trim()) return false;
    if (!silent) {
      const token = state.push('math_inline', 'math', 0);
      token.content = src.slice(start + 2, end);
      token.meta = { display: true };
    }
    state.pos = end + 2;
    return true;
  }

  if (start + 1 >= posMax || isSpace(src[start + 1])) return false;
  let pos = start + 1;
  while (pos < posMax) {
    const ch = src[pos];
    if (ch === '\\') {
      pos += 2;
      continue;
    }
    if (ch === '$') {
      if (!isSpace(src[pos - 1]) && !/\d/.test(src[pos + 1] ?? '')) break;
      return false;
    }
    pos++;
  }
  if (pos >= posMax) return false;

  if (!silent) {
    const token = state.push('math_inline', 'math', 0);
    token.content = src.slice(start + 1, pos);
    token.meta = { display: false };
  }
  state.pos = pos + 1;
  return true;
}

/** A `$$` line opens display math that runs to the next line ending in `$$`. */
function mathBlock(state: StateBlock, startLine: number, endLine: number, silent: boolean): boolean {
  let pos = state.bMarks[startLine] + state.tShift[startLine];
  let max = state.eMarks[startLine];
  if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  if (state.src.slice(pos, pos + 2) !== '$$') return false;

  pos += 2;
  let first = state.src.slice(pos, max);
  let last = '';
  let nextLine = startLine;
  let found = false;

  if (first.trim().endsWith('$$')) {
    // $$ … $$ on one line
    first = first.trim().slice(0, -2);
    found = true;
  } else {
    for (nextLine = startLine + 1; nextLine < endLine; nextLine++) {
      pos = state.bMarks[nextLine] + state.tShift[nextLine];
      max = state.eMarks[nextLine];
      if (pos < max && state.sCount[nextLine] < state.blkIndent) break;
      const line = state.src.slice(pos, max).trim();
      if (line.endsWith('$$')) {
        last = line.slice(0, -2);
        found = true;
        break;
      }
    }
  }
  if (!found) return false;
  if (silent) return true;

  const body =
    nextLine === startLine
      ? first
      : [first, state.getLines(startLine + 1, nextLine, state.tShift[startLine], false), last]
          .filter((part) => part.trim())
          .join('\n');

  const token = state.push('math_block', 'math', 0);
  token.block = true;
  token.content = body.trim();
  token.map = [startLine, nextLine + 1];
  token.markup = '$$';
  state.line = nextLine + 1;
  return true;
}

function mathPlugin(md: MarkdownIt) {
  md.inline.ruler.after('escape', 'math_inline', mathInline);
  md.block.ruler.before('fence', 'math_block', mathBlock, {
    alt: ['paragraph', 'reference', 'blockquote', 'list'],
  });
  md.renderer.rules.math_inline = (tokens, idx) => {
    const token = tokens[idx];
    return token.meta?.display
      ? `<span class="math-display">${renderTex(token.content, true)}</span>`
      : renderTex(token.content, false);
  };
  md.renderer.rules.math_block = (tokens, idx) => {
    const token = tokens[idx];
    return `<div class="math-block"${lineAttrs(token)}>${renderTex(token.content, true)}</div>\n`;
  };
}

// --- Fences: ```math, ```mermaid and wrapped code ---------------------------

/**
 * Wraps the fence renderer (after the line-annotation plugin has wrapped it),
 * so math and diagrams carry the source lines on their outer block, and a
 * code block flagged "wrap" gets the class that wraps its lines.
 */
function fencePlugin(md: MarkdownIt) {
  const base = md.renderer.rules.fence!;
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const lang = token.info.trim().split(/\s+/)[0]?.toLowerCase();
    if (lang === 'math') {
      return `<div class="math-block"${lineAttrs(token)}>${renderTex(token.content.trim(), true)}</div>\n`;
    }
    if (lang === 'mermaid') {
      // The source stays in the page as a code block until the diagram is drawn.
      return (
        `<div class="mermaid-diagram"${lineAttrs(token)}>` +
        `<pre class="mermaid-source"><code>${escapeHtml(token.content)}</code></pre></div>\n`
      );
    }
    const html = base(tokens, idx, options, env, self);
    // "```js wrap": long lines wrap rather than shrink to fit (content styles).
    return infoWraps(token.info) ? html.replace(/^<pre\b([^>]*?)\bclass="([^"]*)"/, '<pre$1class="$2 code-wrap"') : html;
  };
}

// --- ::: containers ----------------------------------------------------------

/** Docusaurus / VitePress admonition names, mapped onto the GitHub alert kinds. */
const ADMONITIONS: Record<string, AlertType> = {
  note: 'note',
  info: 'note',
  tip: 'tip',
  important: 'important',
  warning: 'warning',
  caution: 'caution',
  danger: 'caution',
};

/** `tip Title` (VitePress) or `tip[Title]` (Docusaurus 3) → [name, title]. */
function containerParams(info: string): [string, string] {
  const m = info.trim().match(/^([a-zA-Z]+)\s*(?:\[(.*)\]|(.*))$/);
  return m ? [m[1].toLowerCase(), (m[2] ?? m[3] ?? '').trim()] : ['', ''];
}

function containerPlugin(md: MarkdownIt) {
  for (const name of Object.keys(ADMONITIONS)) {
    md.use(container, name, {
      validate: (params: string) => containerParams(params)[0] === name,
      render: (tokens: Token[], idx: number) => {
        const token = tokens[idx];
        if (token.nesting !== 1) return '</div></div>\n';
        const title = containerParams(token.info)[1];
        return (
          `<div class="markdown-alert markdown-alert-${ADMONITIONS[name]}"${lineAttrs(token)}>` +
          '<span class="markdown-alert-icon"></span><div class="markdown-alert-body">' +
          (title ? `<p class="markdown-alert-title">${md.utils.escapeHtml(title)}</p>` : '') +
          '\n'
        );
      },
    });
  }

  md.use(container, 'details', {
    validate: (params: string) => containerParams(params)[0] === 'details',
    render: (tokens: Token[], idx: number) => {
      const token = tokens[idx];
      if (token.nesting !== 1) return '</details>\n';
      const summary = containerParams(token.info)[1] || 'Details';
      return (
        `<details class="markdown-details"${lineAttrs(token)}>` +
        `<summary>${md.utils.escapeHtml(summary)}</summary>\n`
      );
    },
  });
}

// --- Heading ids and [TOC] ---------------------------------------------------

/** GitHub's heading slug: lower case, punctuation dropped, spaces to dashes. */
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

function inlineText(token: Token): string {
  return (token.children ?? [])
    .filter((t) => t.type === 'text' || t.type === 'code_inline' || t.type === 'emoji')
    .map((t) => t.content)
    .join('');
}

const TOC_RE = /^\s*\[(?:toc|\[toc\])\]\s*$/i;

function headingPlugin(md: MarkdownIt) {
  md.core.ruler.push('heading_ids', (state: StateCore) => {
    const { tokens } = state;
    const used = new Map<string, number>();
    const headings: { level: number; id: string; text: string }[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type !== 'heading_open') continue;
      const text = inlineText(tokens[i + 1]);
      const base = slugify(text) || 'section';
      const n = used.get(base) ?? 0;
      used.set(base, n + 1);
      const id = n === 0 ? base : `${base}-${n}`;
      token.attrSet('id', id);
      headings.push({ level: Number(token.tag.slice(1)), id, text });
    }

    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'paragraph_open' || tokens[i].level !== 0) continue;
      const inline = tokens[i + 1];
      if (inline?.type !== 'inline' || !TOC_RE.test(inline.content)) continue;

      const top = Math.min(...headings.map((h) => h.level));
      const items = headings
        .map(
          (h) =>
            `<li class="toc-level-${h.level - top}"><a href="#${encodeURIComponent(h.id)}">` +
            `${md.utils.escapeHtml(h.text)}</a></li>`,
        )
        .join('');
      const nav = new state.Token('html_block', '', 0);
      nav.content = `<nav class="table-of-contents"${lineAttrs(tokens[i])}><ul>${items}</ul></nav>\n`;
      nav.map = tokens[i].map;
      tokens.splice(i, 3, nav);
    }
  });
}

// --- Page breaks --------------------------------------------------------------

/** The element a page break marker becomes; the PDF starts a new page after it. */
export const PAGE_BREAK_CLASS = 'page-break';

/**
 * Page break markers in the forms other tools print: an element whose inline
 * style breaks the page (most Markdown-to-PDF tools), a `<!-- pagebreak -->`
 * comment, or Pandoc's `\newpage` / `\pagebreak`. Inline styles are stripped
 * by the sanitizer, so each becomes a plain marker the paginator looks for.
 */
const PAGE_BREAK_HTML_RE =
  /^\s*<(div|p|span|hr|br)\b[^>]*\bstyle\s*=\s*(["'])[^"']*\b(?:page-break-(?:before|after)\s*:\s*always|break-(?:before|after)\s*:\s*page)\b[^"']*\2[^>]*>\s*(?:<\/\1>\s*)?$/i;
const PAGE_BREAK_COMMENT_RE = /^\s*<!--\s*(?:page[\s-]?break|new[\s-]?page)\s*-->\s*$/i;
const PAGE_BREAK_TEX_RE = /^\\(?:newpage|pagebreak|clearpage)$/;

function pageBreakPlugin(md: MarkdownIt) {
  md.core.ruler.push('page_breaks', (state: StateCore) => {
    const { tokens } = state;
    const marker = (source: Token) => {
      const token = new state.Token('html_block', '', 0);
      token.content = `<div class="${PAGE_BREAK_CLASS}"${lineAttrs(source)}></div>\n`;
      token.map = source.map;
      return token;
    };
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === 'html_block') {
        if (PAGE_BREAK_HTML_RE.test(token.content) || PAGE_BREAK_COMMENT_RE.test(token.content)) {
          tokens[i] = marker(token);
        }
      } else if (token.type === 'paragraph_open') {
        const inline = tokens[i + 1];
        if (inline?.type === 'inline' && PAGE_BREAK_TEX_RE.test(inline.content.trim())) {
          tokens.splice(i, 3, marker(token));
        }
      }
    }
  });
}

export function extensionsPlugin(md: MarkdownIt) {
  md.inline.ruler.after('emphasis', 'sub', scriptRule('~', 'sub'));
  md.inline.ruler.after('emphasis', 'sup', scriptRule('^', 'sup'));
  md.use(mathPlugin);
  md.use(containerPlugin);
  md.use(headingPlugin);
  md.use(pageBreakPlugin);
}

/** Register after the line-annotation plugin; see fencePlugin. */
export { fencePlugin };
