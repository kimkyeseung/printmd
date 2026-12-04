import MarkdownIt from 'markdown-it';
import { hljs } from './hljs';
import { extractFrontmatter, blankFrontmatter, renderFrontmatterTable } from './frontmatter';
import type { AlertType } from './alertTypes';
import { localImageIdFromUrl } from '@/lib/images/localImages';
import footnote from 'markdown-it-footnote';
import deflist from 'markdown-it-deflist';
import mark from 'markdown-it-mark';
import { full as emoji } from 'markdown-it-emoji';
import { extensionsPlugin, fencePlugin } from './extensions';

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: true,
  highlight: (str: string, lang: string): string => {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return `<pre class="hljs"><code class="language-${lang}">${
          hljs.highlight(str, { language: lang, ignoreIllegals: true }).value
        }</code></pre>`;
      } catch {
        // Fallback to plain code block
      }
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(str)}</code></pre>`;
  },
});

// CJK emphasis fix: markdown-it's CommonMark delimiter scanner treats CJK
// characters as "letters", so emphasis markers (**) adjacent to CJK text fail
// to open/close. We patch scanDelims to treat CJK chars as punctuation, which
// allows delimiters to work at CJK word boundaries.
const CJK_RE = /[\u3000-\u9fff\uac00-\ud7af\uf900-\ufaff]/;

function cjkEmphasisPlugin(mdi: MarkdownIt) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const StateInline = (mdi as any).inline.State;
  const origScanDelims = StateInline.prototype.scanDelims;

  StateInline.prototype.scanDelims = function (start: number, canSplitWord: boolean) {
    // Temporarily replace CJK chars adjacent to the delimiter run with a
    // punctuation character ('.') so the original scanner sees a word boundary.
    const origSrc = this.src;
    const max = this.posMax;

    // Find the delimiter run length
    const marker = origSrc.charCodeAt(start);
    let pos = start;
    while (pos < max && origSrc.charCodeAt(pos) === marker) pos++;

    // Check chars before start and after the run
    const charBefore = start > 0 ? origSrc.charAt(start - 1) : '';
    const charAfter = pos < max ? origSrc.charAt(pos) : '';

    let modified = false;
    let src = origSrc;
    if (charBefore && CJK_RE.test(charBefore)) {
      src = src.substring(0, start - 1) + '.' + src.substring(start);
      modified = true;
    }
    if (charAfter && CJK_RE.test(charAfter)) {
      src = src.substring(0, pos) + '.' + src.substring(pos + 1);
      modified = true;
    }

    if (modified) {
      this.src = src;
    }

    const result = origScanDelims.call(this, start, canSplitWord);

    if (modified) {
      this.src = origSrc;
    }

    return result;
  };
}

md.use(cjkEmphasisPlugin);

// Popular extensions: footnotes ([^1]), ==highlight==, definition lists
// (Term / : definition), :emoji: shortcodes (no :) style shortcuts, which
// would turn ordinary text like "<3" or ":p" into emoji), plus the ones in
// extensions.ts.
md.use(footnote);
md.use(deflist);
md.use(mark);
md.use(emoji, { shortcuts: {} });
md.use(extensionsPlugin);

// Task list plugin: converts `- [ ]` / `- [x]` into checkboxes
function taskListPlugin(mdi: MarkdownIt) {
  mdi.core.ruler.after('inline', 'task-list', (state) => {
    const tokens = state.tokens;

    for (let i = 0; i < tokens.length; i++) {
      // Look for bullet_list_open
      if (tokens[i].type !== 'bullet_list_open') continue;

      let isTaskList = false;
      let j = i + 1;

      // Scan items inside this list to check if any are task items
      while (j < tokens.length && tokens[j].type !== 'bullet_list_close') {
        if (tokens[j].type === 'inline' && tokens[j].content) {
          const match = tokens[j].content.match(/^\[([ xX])\]\s/);
          if (match) {
            isTaskList = true;
            break;
          }
        }
        j++;
      }

      if (!isTaskList) continue;

      // Mark the list as a task list
      tokens[i].attrJoin('class', 'task-list');

      // Process each item
      j = i + 1;
      while (j < tokens.length && tokens[j].type !== 'bullet_list_close') {
        if (tokens[j].type === 'list_item_open') {
          const listItemOpen = tokens[j];
          // Find the inline content of this list item
          let k = j + 1;
          while (k < tokens.length && tokens[k].type !== 'list_item_close') {
            if (tokens[k].type === 'inline' && tokens[k].content) {
              const match = tokens[k].content.match(/^\[([ xX])\]\s/);
              if (match) {
                const checked = match[1] !== ' ';
                const tokenMap = tokens[k].map;
                const sourceLine = tokenMap ? tokenMap[0] : -1;

                listItemOpen.attrJoin('class', 'task-list-item');
                if (checked) {
                  listItemOpen.attrJoin('class', 'task-list-item-checked');
                }

                // Replace the inline content: strip `[ ] ` prefix and prepend checkbox html
                // (no `disabled` — the preview's click handler toggles the markdown source)
                const checkboxHtml =
                  `<input type="checkbox"${checked ? ' checked' : ''} data-line="${sourceLine}"> `;
                tokens[k].content = tokens[k].content.slice(match[0].length);
                tokens[k].children = tokens[k].children || [];

                // Prepend checkbox as html_inline token
                const checkboxToken = new state.Token('html_inline', '', 0);
                checkboxToken.content = checkboxHtml;

                // Remove the text token that contains `[ ] ` or `[x] `
                const children = tokens[k].children;
                if (children && children.length > 0 && children[0].type === 'text') {
                  children[0].content = children[0].content.slice(match[0].length);
                }
                if (children) {
                  children.unshift(checkboxToken);
                }
              }
            }
            k++;
          }
        }
        j++;
      }
    }
  });
}

md.use(taskListPlugin);

// Inline checkbox plugin: converts `[ ]` / `[x]` anywhere in inline content
// (paragraphs, list items after <br>, etc.) into checkbox elements.
// taskListPlugin only handles the "[ ] " at the very start of a list item,
// so this plugin covers all remaining cases — including `[ ]` on lines that
// were joined to a list item via soft breaks.
function inlineCheckboxPlugin(mdi: MarkdownIt) {
  mdi.core.ruler.after('task-list', 'inline-checkbox', (state) => {
    const tokens = state.tokens;

    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'inline' || !tokens[i].children) continue;

      const children = tokens[i].children!;
      const newChildren: typeof children = [];
      let modified = false;

      // Track current line within the inline block for data-line on checkboxes.
      // softbreak/hardbreak increment the line counter so each `[ ]` maps to the
      // correct line in the original markdown source.
      const baseLine = tokens[i].map ? tokens[i].map![0] : 0;
      let currentLine = baseLine;

      for (const child of children) {
        // Preserve non-text children as-is (includes html_inline checkboxes
        // already inserted by taskListPlugin, softbreak, code_inline, etc.)
        if (child.type !== 'text') {
          if (child.type === 'softbreak' || child.type === 'hardbreak') {
            currentLine++;
          }
          newChildren.push(child);
          continue;
        }

        // Match [ ], [x], [X] followed by a space
        const regex = /\[([ xX])\] /g;
        let lastIndex = 0;
        let match;
        let hasMatch = false;

        while ((match = regex.exec(child.content)) !== null) {
          hasMatch = true;
          modified = true;

          if (match.index > lastIndex) {
            const textToken = new state.Token('text', '', 0);
            textToken.content = child.content.slice(lastIndex, match.index);
            newChildren.push(textToken);
          }

          const checked = match[1] !== ' ';
          const cbToken = new state.Token('html_inline', '', 0);
          cbToken.content =
            `<input type="checkbox"${checked ? ' checked' : ''} data-line="${currentLine}"> `;
          newChildren.push(cbToken);

          lastIndex = regex.lastIndex;
        }

        if (hasMatch) {
          if (lastIndex < child.content.length) {
            const textToken = new state.Token('text', '', 0);
            textToken.content = child.content.slice(lastIndex);
            newChildren.push(textToken);
          }
        } else {
          newChildren.push(child);
        }
      }

      if (modified) {
        tokens[i].children = newChildren;
      }
    }
  });
}

md.use(inlineCheckboxPlugin);

// Alert plugin: GitHub-style alerts (callouts).
//
//   > [!NOTE]
//   > Body text
//
// The first line of a blockquote names the kind (NOTE, TIP, IMPORTANT,
// WARNING, CAUTION — case-insensitive, as on GitHub). Text after the marker on
// that line becomes a title. The blockquote renders as
//   <div class="markdown-alert markdown-alert-note">
//     <span class="markdown-alert-icon"></span>
//     <div class="markdown-alert-body">[<p class="markdown-alert-title">…</p>] …</div>
//   </div>
// Runs before inline parsing so the marker line never reaches the text.
const ALERT_MARKER_RE = /^\[!(note|tip|important|warning|caution)\][ \t]*([^\n]*)(?:\n|$)/i;

function alertPlugin(mdi: MarkdownIt) {
  mdi.core.ruler.after('block', 'alert', (state) => {
    const tokens = state.tokens;

    for (let i = 0; i < tokens.length; i++) {
      const open = tokens[i];
      if (open.type !== 'blockquote_open') continue;
      if (tokens[i + 1]?.type !== 'paragraph_open' || tokens[i + 2]?.type !== 'inline') continue;

      const inline = tokens[i + 2];
      const match = inline.content.match(ALERT_MARKER_RE);
      if (!match) continue;

      const type = match[1].toLowerCase() as AlertType;
      const title = match[2].trim();
      const rest = inline.content.slice(match[0].length);

      // Find the matching close at the same nesting level.
      let close = -1;
      for (let j = i + 1; j < tokens.length; j++) {
        if (tokens[j].type === 'blockquote_close' && tokens[j].level === open.level) {
          close = j;
          break;
        }
      }
      if (close === -1) continue;

      open.tag = 'div';
      open.attrJoin('class', `markdown-alert markdown-alert-${type}`);
      tokens[close].tag = 'div';

      const html = (content: string) => {
        const t = new state.Token('html_block', '', 0);
        t.content = content;
        return t;
      };

      const bodyStart = [
        html('<span class="markdown-alert-icon"></span><div class="markdown-alert-body">'),
      ];
      if (title) {
        bodyStart.push(html(`<p class="markdown-alert-title">${mdi.utils.escapeHtml(title)}</p>\n`));
      }

      // Insert the body's closing tag first so index i stays valid.
      tokens.splice(close, 0, html('</div>'));

      if (rest.trim()) {
        // The marker shared a paragraph with the body (`> [!NOTE]\n> text`):
        // keep the paragraph, minus the marker line.
        inline.content = rest;
        for (const t of [tokens[i + 1], inline]) {
          if (t.map) t.map = [t.map[0] + 1, t.map[1]];
        }
        tokens.splice(i + 1, 0, ...bodyStart);
      } else {
        // The marker stood alone in its paragraph: drop that paragraph.
        tokens.splice(i + 1, 3, ...bodyStart);
      }
    }
  });
}

md.use(alertPlugin);

// Line annotation plugin: adds data-line / data-line-end to every block element
// so the preview can map rendered blocks back to source lines.
function lineAnnotationPlugin(mdi: MarkdownIt) {
  mdi.core.ruler.after('inline', 'line-annotation', (state) => {
    for (const token of state.tokens) {
      if (token.nesting >= 0 && token.map) {
        token.attrSet('data-line', String(token.map[0]));
        token.attrSet('data-line-end', String(token.map[1]));
      }
    }
  });

  // Fence blocks: the highlight function returns raw HTML so attrSet doesn't
  // reach the <pre> tag. Override the fence renderer to inject the attributes.
  const defaultFence =
    mdi.renderer.rules.fence ||
    function (tokens, idx, options, _env, self) {
      return self.renderToken(tokens, idx, options);
    };

  mdi.renderer.rules.fence = function (tokens, idx, options, env, self) {
    const token = tokens[idx];
    const result = defaultFence(tokens, idx, options, env, self);
    if (token.map) {
      return result.replace(
        '<pre',
        `<pre data-line="${token.map[0]}" data-line-end="${token.map[1]}"`,
      );
    }
    return result;
  };
}

md.use(lineAnnotationPlugin);
md.use(fencePlugin);

// Images stored in this browser (`![x](printmd-image:<id>)`) render without a
// src: the views fill it in with the stored image's object URL after
// sanitizing (lib/images/localImages.ts), since the sanitizer would drop an
// unknown URL scheme and the browser can't load one anyway.
const defaultImage = md.renderer.rules.image!;
md.renderer.rules.image = function (tokens, idx, options, env, self) {
  const token = tokens[idx];
  const id = localImageIdFromUrl(token.attrGet('src') ?? '');
  if (id) {
    token.attrs = (token.attrs ?? []).filter(([name]) => name !== 'src');
    token.attrSet('data-local-image', id);
  }
  return defaultImage(tokens, idx, options, env, self);
};

// Add target="_blank" to external links
const defaultRender =
  md.renderer.rules.link_open ||
  function (tokens, idx, options, _env, self) {
    return self.renderToken(tokens, idx, options);
  };

md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
  const href = tokens[idx].attrGet('href');
  if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
    tokens[idx].attrSet('target', '_blank');
    tokens[idx].attrSet('rel', 'noopener noreferrer');
  }
  return defaultRender(tokens, idx, options, env, self);
};

export function parseMarkdown(content: string): string {
  const fm = extractFrontmatter(content);
  if (!fm) return md.render(content);
  return renderFrontmatterTable(fm, md.utils.escapeHtml) + md.render(blankFrontmatter(content, fm));
}

export { md };
