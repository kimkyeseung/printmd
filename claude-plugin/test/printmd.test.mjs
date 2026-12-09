// Run with: node --test claude-plugin/test/printmd.test.mjs   (Node 22.18+, which loads the app's .ts directly)
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { describe, it } from 'node:test';
import {
  DEFAULT_BASE_URL,
  MAX_URL_ENCODED_LENGTH,
  encodeDocument,
  hasLocalImages,
  main,
  normalizeBaseUrl,
  parseArgs,
  planOpen,
} from '../scripts/printmd.mjs';
// The web app's own encoder and decoder (the one `?doc=` goes through).
import * as app from '../../lib/share/documentUrl.ts';

const SAMPLES = [
  '# Hello\n\nworld',
  '# 안녕하세요\n\n한국어, 日本語, 中文, emoji 🎉👩‍💻\n',
  '```ts\nconst a = `${b}`;\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n',
  'line\r\nwith CRLF\r\n\ttab and trailing spaces   \n',
  '- '.repeat(2000) + '\n' + 'lorem ipsum '.repeat(500),
];

describe('encodeDocument', () => {
  it('uses the same length limit as the web app', () => {
    assert.equal(MAX_URL_ENCODED_LENGTH, app.MAX_URL_ENCODED_LENGTH);
  });

  SAMPLES.forEach((sample, i) => {
    it(`matches the web app encoder (sample ${i})`, async () => {
      assert.equal(encodeDocument(sample), await app.encodeDocumentToUrl(sample));
    });

    it(`round-trips through the web app decoder (sample ${i})`, async () => {
      assert.equal(await app.decodeDocumentFromUrl(encodeDocument(sample)), sample);
    });
  });

  it('produces URL-safe output without padding', () => {
    for (const sample of SAMPLES) assert.match(encodeDocument(sample), /^[A-Za-z0-9_-]+$/);
  });

  it('handles documents far beyond the URL limit', async () => {
    const big = randomBytes(300_000).toString('base64');
    const encoded = encodeDocument(big);
    assert.ok(encoded.length > MAX_URL_ENCODED_LENGTH);
    assert.equal(await app.decodeDocumentFromUrl(encoded), big);
  });
});

describe('planOpen', () => {
  it('puts a small document in ?doc= and the app reads it back', async () => {
    const doc = '# Title\n\nSome **markdown**.';
    const plan = planOpen(doc, DEFAULT_BASE_URL);
    assert.equal(plan.kind, 'url');
    const url = new URL(plan.url);
    assert.equal(url.origin + url.pathname, 'https://printmd.app/');
    assert.equal(await app.decodeDocumentFromUrl(url.searchParams.get('doc')), doc);
  });

  it('keeps an encoding of exactly the limit in the URL', () => {
    const plan = planOpen('x', DEFAULT_BASE_URL, () => 'a'.repeat(MAX_URL_ENCODED_LENGTH));
    assert.equal(plan.kind, 'url');
  });

  it('falls back to the clipboard one character over the limit', () => {
    const plan = planOpen('x', DEFAULT_BASE_URL, () => 'a'.repeat(MAX_URL_ENCODED_LENGTH + 1));
    assert.deepEqual(plan, { kind: 'clipboard', url: 'https://printmd.app/', content: 'x' });
  });

  it('sends a real oversized document through the clipboard unchanged', () => {
    const big = randomBytes(20_000).toString('hex');
    const plan = planOpen(big, DEFAULT_BASE_URL);
    assert.equal(plan.kind, 'clipboard');
    assert.equal(plan.content, big);
  });

  for (const doc of ['', '   ', '\n\n\t']) {
    it(`reports an empty document (${JSON.stringify(doc)})`, () => {
      assert.deepEqual(planOpen(doc, DEFAULT_BASE_URL), { kind: 'empty' });
    });
  }

  it('uses the configured base URL', () => {
    const plan = planOpen('# hi', 'http://localhost:3000/');
    assert.ok(plan.url.startsWith('http://localhost:3000/?doc='));
  });
});

describe('normalizeBaseUrl', () => {
  for (const [input, expected] of [
    ['https://printmd.app', 'https://printmd.app'],
    ['https://printmd.app/', 'https://printmd.app'],
    ['  http://localhost:3000//  ', 'http://localhost:3000'],
    ['', DEFAULT_BASE_URL],
    [undefined, DEFAULT_BASE_URL],
  ]) {
    it(`${JSON.stringify(input)} → ${expected}`, () => assert.equal(normalizeBaseUrl(input), expected));
  }
});

describe('parseArgs', () => {
  it('defaults to printmd.app and opening the browser', () => {
    assert.deepEqual(parseArgs(['a.md'], {}), { file: 'a.md', baseUrl: DEFAULT_BASE_URL, open: true, help: false });
  });

  it('reads PRINTMD_URL, and --base-url wins over it', () => {
    assert.equal(parseArgs(['a.md'], { PRINTMD_URL: 'http://localhost:3000' }).baseUrl, 'http://localhost:3000');
    assert.equal(
      parseArgs(['a.md', '--base-url', 'http://localhost:4000/'], { PRINTMD_URL: 'http://localhost:3000' }).baseUrl,
      'http://localhost:4000',
    );
    assert.equal(parseArgs(['--url=http://127.0.0.1:3000', 'a.md'], {}).baseUrl, 'http://127.0.0.1:3000');
  });

  it('understands --no-open and rejects a second file', () => {
    assert.equal(parseArgs(['a.md', '--no-open'], {}).open, false);
    assert.throws(() => parseArgs(['a.md', 'b.md'], {}), /Unexpected argument/);
  });
});

describe('hasLocalImages', () => {
  for (const [doc, expected] of [
    ['![shot](./shot.png)', true],
    ['![shot](<my shot.png> "t")', true],
    ['<img src="img/a.png">', true],
    ['![a][ref]\n\n[ref]: ./a.png', true],
    ['![shot](https://example.com/a.png)', false],
    ['![x](data:image/png;base64,AAAA)', false],
    ['```\n![shot](./shot.png)\n```', false],
    ['`![shot](./shot.png)`', false],
    ['[link](./doc.md)', false],
  ]) {
    it(`${JSON.stringify(doc)} → ${expected}`, () => assert.equal(hasLocalImages(doc), expected));
  }
});

describe('main', () => {
  function harness(content, { opened = true, copied = true } = {}) {
    const out = [];
    const calls = { opened: [], copied: [] };
    const deps = {
      readInput: () => content,
      openInBrowser: async (url) => (calls.opened.push(url), opened),
      copyToClipboard: async (text) => (calls.copied.push(text), copied),
    };
    const run = (argv, env = {}) =>
      main(argv, { log: (s) => out.push(s), error: (s) => out.push(s), env, deps });
    return { out, calls, run };
  }

  it('opens a small document in the link', async () => {
    const h = harness('﻿# Hi');
    assert.equal(await h.run(['a.md']), 0);
    assert.equal(h.calls.copied.length, 0);
    const url = new URL(h.calls.opened[0]);
    assert.equal(await app.decodeDocumentFromUrl(url.searchParams.get('doc')), '# Hi'); // BOM dropped
    assert.match(h.out.join('\n'), /^OPENED:/m);
  });

  it('copies a large document and opens the start page', async () => {
    const big = randomBytes(20_000).toString('hex');
    const h = harness(big);
    assert.equal(await h.run(['a.md'], { PRINTMD_URL: 'http://localhost:3000' }), 0);
    assert.deepEqual(h.calls.copied, [big]);
    assert.deepEqual(h.calls.opened, ['http://localhost:3000/']);
    assert.match(h.out.join('\n'), /^CLIPBOARD:/m);
  });

  it('fails when a large document cannot be copied', async () => {
    const h = harness(randomBytes(20_000).toString('hex'), { copied: false });
    assert.equal(await h.run(['a.md']), 1);
    assert.equal(h.calls.opened.length, 0);
  });

  it('prints the link when no browser opens', async () => {
    const h = harness('# Hi', { opened: false });
    assert.equal(await h.run(['a.md']), 0);
    assert.match(h.out.join('\n'), /^URL: https:\/\/printmd\.app\/\?doc=/m);
  });

  it('only prints the link with --no-open', async () => {
    const h = harness('# Hi');
    assert.equal(await h.run(['a.md', '--no-open']), 0);
    assert.equal(h.calls.opened.length, 0);
    assert.match(h.out.join('\n'), /^URL: /m);
  });

  it('warns about local images', async () => {
    const h = harness('# Hi\n\n![](./a.png)');
    await h.run(['a.md']);
    assert.match(h.out.join('\n'), /^NOTE: .*local files/m);
  });

  it('rejects an empty document and a missing file argument', async () => {
    assert.equal(await harness('  \n').run(['a.md']), 1);
    assert.equal(await harness('# x').run([]), 2);
  });
});
