import { describe, it, expect } from 'vitest';
import { parseMarkdown } from '../parser';
import { sanitizeHtml } from '../sanitizer';
import { slugify } from '../extensions';
import { findMermaidSources, resolveMermaidInHtml } from '@/hooks/useMermaid';

const render = (md: string) => sanitizeHtml(parseMarkdown(md));

describe('subscript and superscript', () => {
  it('renders H~2~O and x^2^', () => {
    const html = render('H~2~O and x^2^');
    expect(html).toContain('H<sub>2</sub>O');
    expect(html).toContain('x<sup>2</sup>');
  });

  it('leaves ~~strikethrough~~ alone', () => {
    expect(render('~~gone~~')).toContain('<s>gone</s>');
  });

  it('keeps number ranges and spaced tildes as text', () => {
    const html = render('1~3, 4~6 and a ~ b ~ c, 10~20%');
    expect(html).not.toContain('<sub>');
  });

  it('does not treat footnote refs as superscript', () => {
    const html = render('Text[^1] and 2^10\n\n[^1]: Note');
    expect(html).toContain('footnote-ref');
    expect(html).not.toContain('<sup>10');
  });
});

describe('highlight, emoji, footnotes, definition lists', () => {
  it('renders ==highlight==', () => {
    expect(render('a ==marked== b')).toContain('<mark>marked</mark>');
  });

  it('does not highlight comparisons like a == b', () => {
    expect(render('if a == b == c')).not.toContain('<mark>');
  });

  it('turns :shortcodes: into emoji but not text smileys or times', () => {
    const html = render(':rocket: <3 :p :) 12:30:45');
    expect(html).toContain('🚀');
    expect(html).toContain('&lt;3 :p :) 12:30:45');
  });

  it('renders footnotes at the end', () => {
    const html = render('Claim[^src].\n\n[^src]: Source text');
    expect(html).toMatch(/<sup class="footnote-ref"><a href="#fn1" id="fnref1">\[1\]<\/a><\/sup>/);
    expect(html).toContain('<section class="footnotes">');
    expect(html).toContain('Source text');
  });

  it('renders definition lists', () => {
    const html = render('Term\n: Definition');
    expect(html).toMatch(/<dl[^>]*>\s*<dt[^>]*>Term<\/dt>\s*<dd[^>]*>Definition<\/dd>/);
  });
});

describe('math', () => {
  it('renders $inline$ and $$block$$ as MathML', () => {
    const html = render('Energy $E=mc^2$\n\n$$\n\\frac{a}{b}\n$$');
    expect(html).toContain('<msup><mi>c</mi><mn>2</mn></msup>');
    expect(html).toMatch(/<div class="math-block"[^>]*>[\s\S]*<mfrac>/);
    // The TeX source annotation is dropped
    expect(html).not.toContain('annotation');
  });

  it('renders ```math fences', () => {
    expect(render('```math\n\\sqrt{2}\n```')).toContain('<msqrt>');
  });

  it('keeps prices and escaped dollars as text', () => {
    const html = render('It costs $5 or $10. Literal \\$x\\$.');
    expect(html).not.toContain('<math');
    expect(html).toContain('$5 or $10');
  });

  it('leaves dollars in code alone', () => {
    expect(render('`echo $HOME $PATH`')).not.toContain('<math');
  });
});

describe('::: containers', () => {
  it('draws admonitions as alerts, with a title', () => {
    const html = render(':::tip Pro tip\nBody\n:::');
    expect(html).toContain('class="markdown-alert markdown-alert-tip"');
    expect(html).toContain('<p class="markdown-alert-title">Pro tip</p>');
    expect(html).toContain('Body');
  });

  it('maps Docusaurus names (danger, info) and [Title] syntax', () => {
    expect(render(':::danger\nx\n:::')).toContain('markdown-alert-caution');
    const html = render(':::info[Heads up]\nx\n:::');
    expect(html).toContain('markdown-alert-note');
    expect(html).toContain('Heads up');
  });

  it('renders :::details as a collapsible block', () => {
    const html = render(':::details More\nHidden\n:::');
    expect(html).toMatch(/<details class="markdown-details"[^>]*><summary>More<\/summary>/);
  });

  it('leaves unknown container names as text', () => {
    expect(render(':::steps\nx\n:::')).toContain(':::steps');
  });
});

describe('heading ids and [TOC]', () => {
  it('slugs like GitHub', () => {
    expect(slugify('Install & Run!')).toBe('install--run');
    expect(slugify('설치 방법')).toBe('설치-방법');
  });

  it('gives headings unique ids', () => {
    const html = render('## Setup\n\n## Setup');
    expect(html).toContain('id="setup"');
    expect(html).toContain('id="setup-1"');
  });

  it('replaces [TOC] with links to the headings', () => {
    const html = render('[TOC]\n\n# A\n\n## B');
    expect(html).toMatch(/<nav class="table-of-contents"[^>]*><ul><li class="toc-level-0"><a href="#a">A<\/a><\/li><li class="toc-level-1"><a href="#b">B<\/a>/);
  });

  it('leaves [TOC] inside a sentence as text', () => {
    expect(render('See [TOC] here')).toContain('See [TOC] here');
  });
});

describe('mermaid', () => {
  it('keeps the source in a placeholder until drawn', () => {
    const html = render('```mermaid\ngraph TD; A-->B\n```');
    expect(html).toMatch(/<div class="mermaid-diagram"[^>]*><pre class="mermaid-source"><code>graph TD; A--&gt;B\n<\/code><\/pre><\/div>/);
    expect(findMermaidSources(html)).toEqual(['graph TD; A-->B\n']);
    expect(resolveMermaidInHtml(html, () => '<svg></svg>')).toContain('<div class="mermaid-diagram" data-line="0" data-line-end="3"><svg></svg></div>');
  });
});

describe('page breaks', () => {
  const marker = /<div class="page-break"[^>]*><\/div>/g;
  const breaks = (md: string) => render(md).match(marker)?.length ?? 0;

  it('turns the usual page break markers into one marker each', () => {
    for (const line of [
      '<div style="page-break-after: always"></div>',
      "<div style='page-break-after:always;'></div>",
      '<div style="page-break-before: always"></div>',
      '<div style="break-after: page"></div>',
      '<p style="page-break-after: always">',
      '<hr style="page-break-after: always">',
      '<!-- pagebreak -->',
      '<!-- page-break -->',
      '<!-- PAGE BREAK -->',
      '<!-- newpage -->',
      '\\newpage',
      '\\pagebreak',
    ]) {
      expect(breaks(`before\n\n${line}\n\nafter`), line).toBe(1);
    }
  });

  it('keeps the text on both sides', () => {
    const html = render('before\n\n<!-- pagebreak -->\n\nafter');
    expect(html).toMatch(/<p[^>]*>before<\/p>\s*<div class="page-break"[^>]*><\/div>\s*<p[^>]*>after<\/p>/);
  });

  it('leaves other HTML, comments and text alone', () => {
    expect(breaks('<div style="color: red">x</div>')).toBe(0);
    expect(breaks('<!-- a note about page breaks -->')).toBe(0);
    expect(breaks('Use \\newpage to break the page.')).toBe(0);
    expect(breaks('```\n\\newpage\n<!-- pagebreak -->\n```')).toBe(0);
  });
});

describe('sanitizer', () => {
  it('keeps <kbd>, <details>, and ordered list starts', () => {
    const html = render('<kbd>Ctrl</kbd>\n\n<details><summary>s</summary>x</details>\n\n3. three');
    expect(html).toContain('<kbd>Ctrl</kbd>');
    expect(html).toContain('<details><summary>s</summary>');
    expect(html).toContain('<ol start="3"');
  });
});
