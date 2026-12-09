import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BASE_URL,
  MAX_URL_ENCODED_LENGTH,
  encodeDocument,
  normalizeBaseUrl,
  planOpen,
} from '../src/documentUrl';
// The web app's own encoder and decoder (the one `?doc=` goes through).
import * as app from '../../lib/share/documentUrl';

const SAMPLES = [
  '# Hello\n\nworld',
  '# 안녕하세요\n\n한국어, 日本語, 中文, emoji 🎉👩‍💻\n',
  '```ts\nconst a = `${b}`;\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n',
  'line\r\nwith CRLF\r\n\ttab and trailing spaces   \n',
  '- '.repeat(2000) + '\n' + 'lorem ipsum '.repeat(500),
];

describe('encodeDocument', () => {
  it('uses the same length limit as the web app', () => {
    expect(MAX_URL_ENCODED_LENGTH).toBe(app.MAX_URL_ENCODED_LENGTH);
  });

  it.each(SAMPLES.map((s, i) => [i, s]))('matches the web app encoder (sample %i)', async (_i, sample) => {
    expect(encodeDocument(sample)).toBe(await app.encodeDocumentToUrl(sample));
  });

  it.each(SAMPLES.map((s, i) => [i, s]))('round-trips through the web app decoder (sample %i)', async (_i, sample) => {
    expect(await app.decodeDocumentFromUrl(encodeDocument(sample))).toBe(sample);
  });

  it('produces URL-safe output without padding', () => {
    for (const sample of SAMPLES) {
      expect(encodeDocument(sample)).toMatch(/^[A-Za-z0-9_-]+$/);
    }
  });

  it('handles documents far beyond the URL limit', async () => {
    const big = randomBytes(300_000).toString('base64');
    const encoded = encodeDocument(big);
    expect(encoded.length).toBeGreaterThan(MAX_URL_ENCODED_LENGTH);
    expect(await app.decodeDocumentFromUrl(encoded)).toBe(big);
  });
});

describe('planOpen', () => {
  it('puts a small document in ?doc= and the app reads it back', async () => {
    const doc = '# Title\n\nSome **markdown**.';
    const plan = planOpen(doc, DEFAULT_BASE_URL);
    expect(plan.kind).toBe('url');
    if (plan.kind !== 'url') return;

    const url = new URL(plan.url);
    expect(url.origin + url.pathname).toBe('https://printmd.app/');
    const param = url.searchParams.get('doc');
    expect(param).not.toBeNull();
    expect(await app.decodeDocumentFromUrl(param!)).toBe(doc);
  });

  it('keeps an encoding of exactly the limit in the URL', () => {
    const plan = planOpen('x', DEFAULT_BASE_URL, () => 'a'.repeat(MAX_URL_ENCODED_LENGTH));
    expect(plan.kind).toBe('url');
  });

  it('falls back to the clipboard one character over the limit', () => {
    const plan = planOpen('x', DEFAULT_BASE_URL, () => 'a'.repeat(MAX_URL_ENCODED_LENGTH + 1));
    expect(plan).toEqual({ kind: 'clipboard', url: 'https://printmd.app/', content: 'x' });
  });

  it('sends a real oversized document through the clipboard unchanged', () => {
    const big = randomBytes(20_000).toString('hex');
    const plan = planOpen(big, DEFAULT_BASE_URL);
    expect(plan.kind).toBe('clipboard');
    if (plan.kind === 'clipboard') expect(plan.content).toBe(big);
  });

  it.each(['', '   ', '\n\n\t'])('reports an empty document (%j)', (doc) => {
    expect(planOpen(doc, DEFAULT_BASE_URL)).toEqual({ kind: 'empty' });
  });

  it('uses the configured base URL', () => {
    const plan = planOpen('# hi', 'http://localhost:3000/');
    expect(plan.kind).toBe('url');
    if (plan.kind === 'url') expect(plan.url.startsWith('http://localhost:3000/?doc=')).toBe(true);
  });
});

describe('normalizeBaseUrl', () => {
  it.each([
    ['https://printmd.app', 'https://printmd.app'],
    ['https://printmd.app/', 'https://printmd.app'],
    ['  http://localhost:3000//  ', 'http://localhost:3000'],
    ['', DEFAULT_BASE_URL],
    [undefined, DEFAULT_BASE_URL],
  ])('%j → %j', (input, expected) => {
    expect(normalizeBaseUrl(input)).toBe(expected);
  });
});
