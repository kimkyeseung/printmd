import { describe, it, expect } from 'vitest';
import { buildRssFeed, rssUrl } from '../rss';

const posts = [
  {
    slug: 'newer',
    title: 'A & B <tips>',
    description: 'Say "hi"',
    date: '2025-02-01',
    tags: ['markdown', 'pdf'],
    readingTime: 3,
  },
  {
    slug: 'older',
    title: 'Older post',
    description: 'Older',
    date: '2025-01-15',
    tags: [],
    readingTime: 1,
  },
];

describe('buildRssFeed', () => {
  const xml = buildRssFeed({ locale: 'ko', title: '블로그', description: '설명', posts });

  it('describes the language blog as an RSS 2.0 channel', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('<title>블로그 | printmd</title>');
    expect(xml).toContain('<link>https://printmd.app/ko/blog</link>');
    expect(xml).toContain('<language>ko-kr</language>');
    expect(xml).toContain(`<atom:link href="${rssUrl('ko')}" rel="self"`);
  });

  it('lists every post with its link, date and tags', () => {
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(xml).toContain('<link>https://printmd.app/ko/blog/newer</link>');
    expect(xml).toContain('<guid isPermaLink="true">https://printmd.app/ko/blog/older</guid>');
    expect(xml).toContain('<pubDate>Sat, 01 Feb 2025 00:00:00 GMT</pubDate>');
    expect(xml).toContain('<lastBuildDate>Sat, 01 Feb 2025 00:00:00 GMT</lastBuildDate>');
    expect(xml).toContain('<category>pdf</category>');
  });

  it('escapes XML special characters in text', () => {
    expect(xml).toContain('<title>A &amp; B &lt;tips&gt;</title>');
    expect(xml).toContain('<description>Say &quot;hi&quot;</description>');
  });
});

describe('rssUrl', () => {
  it('points at the per-language feed', () => {
    expect(rssUrl('en')).toBe('https://printmd.app/en/blog/rss.xml');
  });
});
