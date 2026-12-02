import { describe, it, expect } from 'vitest';
import { DEFAULT_CONTENT } from '../defaultContent';
import { parseMarkdown } from '@/lib/markdown/parser';
import { locales } from '@/lib/i18n/config';

describe('DEFAULT_CONTENT', () => {
  it.each(locales)('%s shows off the main syntax', (locale) => {
    const html = parseMarkdown(DEFAULT_CONTENT[locale]);
    expect(html).toContain('class="frontmatter"');
    for (const kind of ['note', 'tip', 'important', 'warning', 'caution']) {
      expect(html).toContain(`markdown-alert-${kind}`);
    }
    expect(html).toContain('markdown-alert-title');
    expect(html).toContain('task-list');
    expect(html).toContain('language-python');
    expect(html).toContain('<table');
    // Extensions
    expect(html).toContain('<sub>2</sub>');
    expect(html).toContain('<mark>');
    expect(html).toContain('<mfrac>');
    expect(html).toContain('mermaid-source');
    expect(html).toContain('class="footnotes"');
    expect(html).toContain('<details class="markdown-details"');
    expect(html).toContain('<dt');
    // Code samples must not leak template-literal syntax into the document.
    expect(DEFAULT_CONTENT[locale]).not.toContain('${');
  });

  it('has the same structure in every locale', () => {
    const shape = (md: string) => (md.match(/^#{1,6} |^> \[!|^```/gm) ?? []).join('');
    const ko = shape(DEFAULT_CONTENT.ko);
    for (const locale of locales) expect(shape(DEFAULT_CONTENT[locale])).toBe(ko);
  });
});
