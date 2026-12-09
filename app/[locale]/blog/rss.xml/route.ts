import { notFound } from 'next/navigation';
import { locales, isLocale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getAllPosts } from '@/lib/blog';
import { buildRssFeed } from '@/lib/blog/rss';

// Posts live in content/blog, so each language's feed is built once at build time.
export const dynamic = 'force-static';

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> },
) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const xml = buildRssFeed({
    locale,
    title: dict.blog.title,
    description: dict.blog.description,
    posts: getAllPosts(locale),
  });

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
