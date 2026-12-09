import type { BlogPostMeta } from './index';
import { localeTags, type Locale } from '@/lib/i18n/config';
import { SITE_NAME, localeUrl } from '@/lib/seo/metadata';

/** Path after the locale prefix where each language's feed is served. */
export const RSS_PATH = '/blog/rss.xml';

export function rssUrl(locale: Locale): string {
  return localeUrl(locale, RSS_PATH);
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** RFC 822 date for RSS, from a `YYYY-MM-DD` front-matter date (UTC midnight). */
function rssDate(date: string): string | null {
  const time = Date.parse(date);
  return Number.isNaN(time) ? null : new Date(time).toUTCString();
}

interface RssFeedOptions {
  locale: Locale;
  title: string;
  description: string;
  /** Newest first, as getAllPosts returns them. */
  posts: BlogPostMeta[];
}

/** RSS 2.0 feed of one language's blog, for Naver Search Advisor and feed readers. */
export function buildRssFeed({ locale, title, description, posts }: RssFeedOptions): string {
  const blogUrl = localeUrl(locale, '/blog');
  const lastDate = posts.map((p) => rssDate(p.date)).find(Boolean);

  const items = posts.map((post) => {
    const url = localeUrl(locale, `/blog/${post.slug}`);
    const pubDate = rssDate(post.date);
    return [
      '    <item>',
      `      <title>${escapeXml(post.title)}</title>`,
      `      <link>${url}</link>`,
      `      <guid isPermaLink="true">${url}</guid>`,
      `      <description>${escapeXml(post.description)}</description>`,
      ...(pubDate ? [`      <pubDate>${pubDate}</pubDate>`] : []),
      ...post.tags.map((tag) => `      <category>${escapeXml(String(tag))}</category>`),
      '    </item>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(`${title} | ${SITE_NAME}`)}</title>`,
    `    <link>${blogUrl}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    `    <language>${localeTags[locale].toLowerCase()}</language>`,
    `    <atom:link href="${rssUrl(locale)}" rel="self" type="application/rss+xml"/>`,
    ...(lastDate ? [`    <lastBuildDate>${lastDate}</lastBuildDate>`] : []),
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
