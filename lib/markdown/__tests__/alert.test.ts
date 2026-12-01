import { describe, it, expect } from 'vitest';
import { parseMarkdown } from '../parser';

describe('GitHub-style alerts', () => {
  it('renders a marker on its own line as an alert box', () => {
    const html = parseMarkdown('> [!NOTE]\n>\n> Body **text**');
    expect(html).toContain('class="markdown-alert markdown-alert-note"');
    expect(html).toContain('<span class="markdown-alert-icon"></span><div class="markdown-alert-body">');
    expect(html).toContain('Body <strong>text</strong>');
    expect(html).not.toContain('[!NOTE]');
    expect(html).not.toContain('<blockquote');
  });

  it('keeps body text that shares the marker paragraph', () => {
    const html = parseMarkdown('> [!warning]\n> Careful here');
    expect(html).toContain('markdown-alert-warning');
    expect(html).toContain('<p data-line="1" data-line-end="2">Careful here</p>');
    expect(html).not.toMatch(/\[!warning\]/i);
    expect(html).not.toContain('<br');
  });

  it('uses text after the marker as an escaped title', () => {
    const html = parseMarkdown('> [!TIP] 알아두면 <좋은> 점\n> 본문');
    expect(html).toContain('<p class="markdown-alert-title">알아두면 &lt;좋은&gt; 점</p>');
    expect(html).toContain('본문');
  });

  it.each(['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'])('supports %s', (kind) => {
    expect(parseMarkdown(`> [!${kind}]\n> x`)).toContain(`markdown-alert-${kind.toLowerCase()}`);
  });

  it('leaves ordinary and unknown blockquotes alone', () => {
    expect(parseMarkdown('> plain quote')).toContain('<blockquote');
    expect(parseMarkdown('> [!FOO]\n> x')).toContain('<blockquote');
    expect(parseMarkdown('> text\n> [!NOTE]')).toContain('<blockquote');
  });

  it('closes the right element when alerts contain nested quotes', () => {
    const html = parseMarkdown('> [!NOTE]\n> outer\n> > inner\n\nafter');
    expect(html).toContain('<blockquote');
    const alertEnd = html.indexOf('</div></div>');
    expect(alertEnd).toBeGreaterThan(html.indexOf('</blockquote>'));
    expect(html.indexOf('<p data-line="4"')).toBeGreaterThan(alertEnd);
  });
});

describe('alert styles', () => {
  it('picks the accent palette from the text colour', async () => {
    const { getContentStyles } = await import('../contentStyles');
    const light = getContentStyles({ textColor: '#1a1a1a' });
    const dark = getContentStyles({ textColor: '#e6e6e6' });
    expect(light).toContain('--alert-color: #0969da');
    expect(dark).toContain('--alert-color: #4493f8');
    for (const kind of ['note', 'tip', 'important', 'warning', 'caution']) {
      expect(light).toContain(`.markdown-alert-${kind} {`);
    }
  });
});

describe('alert element styles', () => {
  it('turns a kind’s colour into its accent and keeps kinds apart from the common rule', async () => {
    const { generateElementStylesCss } = await import('@/lib/themes/cssVariables');
    const css = generateElementStylesCss({
      // Colours the panel no longer offers for the common element are dropped.
      alert: { color: '#333333', paddingTop: 20, backgroundColor: '#000000', borderColor: '#772020' },
      alertWarning: { color: '#ff8800', backgroundColor: '#fff4e0', borderColor: '#ffbb66' },
    });
    expect(css).toContain('.preview-content .markdown-alert { color: #333333; padding-top: 20px }');
    expect(css).toContain(
      '.preview-content .markdown-alert.markdown-alert-warning { --alert-color: #ff8800; --alert-rgb: 255, 136, 0; background-color: #fff4e0; border-color: #ffbb66 }',
    );
  });

  it('mixes the background and border tints from the accent', async () => {
    const { getContentStyles, getAlertDefaultColors } = await import('../contentStyles');
    expect(getContentStyles({ textColor: '#1a1a1a' })).toContain(
      '--alert-bg: rgba(var(--alert-rgb), 0.06)',
    );
    const d = getAlertDefaultColors('note', '#1a1a1a', '#ffffff');
    expect(d.accent).toBe('#0969da');
    // 6% of #0969da over white
    expect(d.background).toBe('#f0f6fd');
    expect(getAlertDefaultColors('note', '#1a1a1a', '#ffffff', '#ff0000').background).toBe('#fff0f0');
  });
});
