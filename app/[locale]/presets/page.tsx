import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo/metadata';
import Link from 'next/link';
import { locales, type Locale } from '@/lib/i18n/config';
import { CJK_KEYWORDS } from '@/lib/seo/cjkKeywords';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { themePresets, themeElementStyles, presetKeys } from '@/lib/themes/presets';
import { THEME_LONG_DESC } from '@/lib/themes/longDescriptions';
import { THEME_NAMES } from '@/types/theme';
import type { ElementStyle } from '@/types/style';
import { SiteFooter } from '@/components/layout';
import { PRESETS_CONTENT } from './content';

function isValidLocale(locale: string): locale is Locale {
  return locales.includes(locale as Locale);
}

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  const content = PRESETS_CONTENT[locale];

  const keywords = locale === 'zh' ? CJK_KEYWORDS.presets.zh : locale === 'ja' ? CJK_KEYWORDS.presets.ja : locale === 'ko'
    ? ['마크다운 스타일', '마크다운 테마', '마크다운 CSS', '마크다운 프리셋', 'PDF 스타일', '마크다운 PDF 테마', 'printmd 프리셋', '커스텀 PDF 스타일', '마크다운 커스터마이즈', 'markdown theme preset']
    : ['markdown styles', 'markdown theme', 'markdown css', 'markdown preset', 'PDF style', 'markdown PDF theme', 'printmd presets', 'custom PDF style', 'markdown customize', 'markdown to pdf themes', 'pdf styling presets'];

  return buildPageMetadata({
    locale,
    path: '/presets',
    title: content.metaTitle,
    description: content.metaDescription,
    keywords,
  });
}

function PresetCard({
  name,
  description,
  styles,
  inlineCode,
  sample,
  href,
}: {
  name: string;
  description: string;
  styles: typeof themePresets.default;
  inlineCode?: ElementStyle;
  sample: (typeof PRESETS_CONTENT)[Locale]['sample'];
  href: string;
}) {
  return (
    <Link
      href={href}
      className="block overflow-hidden rounded-xl border border-gray-200 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      {/* Preview */}
      <div
        className="p-6"
        style={{
          backgroundColor: styles.backgroundColor,
          color: styles.textColor,
          fontFamily: styles.fontFamily,
          fontSize: `${Math.min(styles.fontSize, 14)}px`,
          lineHeight: styles.lineHeight,
        }}
      >
        <div style={{ maxWidth: 400 }}>
          <p style={{ fontSize: '1.25em', fontWeight: 700, marginBottom: 8 }}>{sample.heading}</p>
          <p style={{ marginBottom: 8 }}>
            {sample.body} <strong>{sample.bold}</strong>
          </p>
          <ul style={{ paddingLeft: 20, marginBottom: 8 }}>
            <li>{sample.items[0]}</li>
            <li>{sample.items[1]}</li>
          </ul>
          <code
            style={{
              backgroundColor: inlineCode?.backgroundColor ?? styles.codeBackground,
              color: inlineCode?.color,
              padding: '2px 6px',
              borderRadius: 4,
              fontSize: '0.875em',
            }}
          >
            {sample.code}
          </code>
          <p style={{ marginTop: 8 }}>
            <span style={{ color: styles.linkColor, textDecoration: 'underline' }}>
              {sample.link}
            </span>
          </p>
        </div>
      </div>
      {/* Info */}
      <div className="border-t border-gray-200 bg-white px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-semibold text-gray-900">{name}</h3>
            <p className="mt-1 text-sm text-gray-500">{description}</p>
          </div>
          <div className="flex shrink-0 gap-1.5 pt-0.5">
            {[styles.backgroundColor, styles.textColor, styles.linkColor].map(
              (color, i) => (
                <span
                  key={i}
                  className="h-5 w-5 rounded-full border border-gray-300"
                  style={{ backgroundColor: color }}
                />
              )
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

export default async function PresetsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  const locale = isValidLocale(localeParam) ? localeParam : 'en';
  const dict = await getDictionary(locale);
  const t = dict.presets;
  const content = PRESETS_CONTENT[locale];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: content.heading,
      description: content.metaDescription,
      url: `https://printmd.app/${locale}/presets`,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: presetKeys.map((key, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: THEME_NAMES[key],
          description: THEME_LONG_DESC[locale][key],
          url: `https://printmd.app/${locale}/presets/${key}`,
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'printmd', item: `https://printmd.app/${locale}` },
        { '@type': 'ListItem', position: 2, name: t.title, item: `https://printmd.app/${locale}/presets` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: content.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: { '@type': 'Answer', text: faq.a },
      })),
    },
  ];

  return (
    <div className="h-screen overflow-y-auto bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-b border-gray-200 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <Link
            href={`/${locale}`}
            className="text-sm text-blue-600 hover:text-blue-700"
          >
            ← printmd
          </Link>
          <h1 className="mt-4 text-4xl font-bold text-gray-900">{content.heading}</h1>
          <p className="mt-2 text-gray-600">{content.subtitle}</p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="mb-6 text-2xl font-bold text-gray-900">{content.galleryHeading}</h2>
        <div className="grid gap-8 sm:grid-cols-2">
          {presetKeys.map((key) => (
            <PresetCard
              key={key}
              name={THEME_NAMES[key]}
              description={THEME_LONG_DESC[locale][key]}
              styles={themePresets[key]}
              inlineCode={themeElementStyles[key]?.inlineCode}
              sample={content.sample}
              href={`/${locale}/presets/${key}`}
            />
          ))}
        </div>

        <section className="mt-16">
          <h2 className="text-2xl font-bold text-gray-900">{content.howToHeading}</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-2">
            {content.steps.map((step, i) => (
              <li key={step.name}>
                <h3 className="font-semibold text-gray-900">
                  {i + 1}. {step.name}
                </h3>
                <p className="mt-1 text-gray-600">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16">
          <h2 className="text-2xl font-bold text-gray-900">{content.elementsHeading}</h2>
          <p className="mt-2 text-gray-600">{content.elementsIntro}</p>
          <dl className="mt-6 grid gap-6 sm:grid-cols-2">
            {content.elements.map((element) => (
              <div key={element.name}>
                <dt className="font-semibold text-gray-900">{element.name}</dt>
                <dd className="mt-1 text-gray-600">{element.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link href={`/${locale}/themes/table-styling`} className="text-blue-600 hover:text-blue-700">
              {content.tableLink} →
            </Link>
            <Link href={`/${locale}/themes/colors`} className="text-blue-600 hover:text-blue-700">
              {content.colorLink} →
            </Link>
          </p>
        </section>

        <section className="mt-16">
          <h2 className="text-2xl font-bold text-gray-900">{content.faqHeading}</h2>
          <dl className="mt-2 divide-y divide-gray-200">
            {content.faqs.map((faq) => (
              <div key={faq.q} className="py-6">
                <dt className="font-semibold text-gray-900">{faq.q}</dt>
                <dd className="mt-2 text-gray-600">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* CTA */}
        <section className="mt-16 text-center">
          <p className="text-gray-600 mb-4">{t.cta}</p>
          <Link
            href={`/${locale}`}
            className="inline-block bg-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors"
          >
            {t.ctaButton}
          </Link>
        </section>
      </main>
      <SiteFooter locale={locale} dict={dict.footer} />
    </div>
  );
}
