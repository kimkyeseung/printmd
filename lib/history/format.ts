/** Dates and times shown in the version history, in the page's language. */

import { localeTags, isLocale, defaultLocale } from '@/lib/i18n/config';

function tag(locale: string | undefined): string {
  return localeTags[isLocale(locale) ? locale : defaultLocale];
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** "오후 3:20", "3:20 PM", "15:20": the time as the language writes it. */
export function timeLabel(ts: number, locale: string | undefined): string {
  return new Intl.DateTimeFormat(tag(locale), { hour: 'numeric', minute: '2-digit' }).format(ts);
}

/**
 * The day a version was kept, for the list's group headings: "Today",
 * "Yesterday", else the date (with the year only when it isn't this year's).
 */
export function dayLabel(
  ts: number,
  locale: string | undefined,
  words: { today: string; yesterday: string },
  now: number = Date.now(),
): string {
  const day = startOfDay(ts);
  const today = startOfDay(now);
  if (day === today) return words.today;
  // Not 24 hours back: a day around a clock change is 23 or 25 hours long.
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === yesterday.getTime()) return words.yesterday;
  const sameYear = new Date(ts).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(tag(locale), {
    month: 'long',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(ts);
}

/** Key for grouping versions by the day they were kept. */
export function dayKey(ts: number): number {
  return startOfDay(ts);
}

/** "Yesterday 18:02" */
export function dayTimeLabel(
  ts: number,
  locale: string | undefined,
  words: { today: string; yesterday: string },
): string {
  return `${dayLabel(ts, locale, words)} ${timeLabel(ts, locale)}`;
}
