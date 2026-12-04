/**
 * Split a line into words for highlighting changes inside it.
 *
 * Intl.Segmenter knows where words end in every script: spaces in Korean or
 * English, dictionaries in Japanese and Chinese, which have none. No locale
 * is given, so a Japanese document compares well under a Korean UI too.
 * Spaces and punctuation are kept as tokens of their own, so joining the
 * tokens gives the line back exactly.
 */

type Segmenter = { segment: (input: string) => Iterable<{ segment: string }> };

let segmenter: Segmenter | null | undefined;

function getSegmenter(): Segmenter | null {
  if (segmenter === undefined) {
    const Ctor = (Intl as unknown as { Segmenter?: new (locale?: string, options?: object) => Segmenter }).Segmenter;
    segmenter = Ctor ? new Ctor(undefined, { granularity: 'word' }) : null;
  }
  return segmenter;
}

/** Words, runs of spaces and single punctuation marks, for runtimes without Intl.Segmenter. */
const FALLBACK_RE = /\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu;

export function tokenize(text: string): string[] {
  if (!text) return [];
  const seg = getSegmenter();
  if (seg) return Array.from(seg.segment(text), (s) => s.segment);
  return text.match(FALLBACK_RE) ?? [text];
}

/** For tests: use (or stop using) Intl.Segmenter. */
export function setSegmenterForTests(value: Segmenter | null | undefined): void {
  segmenter = value;
}
