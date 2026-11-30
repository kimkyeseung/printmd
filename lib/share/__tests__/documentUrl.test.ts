import { describe, it, expect } from 'vitest';
import { encodeDocumentToUrl, decodeDocumentFromUrl, buildDocumentShareUrl, MAX_URL_ENCODED_LENGTH } from '../documentUrl';

/** Varied Korean prose, which compresses about as poorly as real writing. */
function koreanText(chars: number): string {
  const syllables = '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초코토포호';
  let seed = 7;
  let out = '';
  while (out.length < chars) {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    out += syllables[seed % syllables.length];
    if (seed % 5 === 0) out += ' ';
    if (seed % 97 === 0) out += '\n\n';
  }
  return out;
}

describe('documentUrl', () => {
  describe('encodeDocumentToUrl / decodeDocumentFromUrl', () => {
    it('round-trips simple content', async () => {
      const content = '# Hello World\n\nThis is a test.';
      const encoded = await encodeDocumentToUrl(content);

      expect(encoded).toBeTruthy();
      expect(typeof encoded).toBe('string');
      // base64url should not contain +, /, or =
      expect(encoded).not.toMatch(/[+/=]/);

      const decoded = await decodeDocumentFromUrl(encoded);
      expect(decoded).toBe(content);
    });

    it('round-trips unicode content (Korean)', async () => {
      const content = '# 마크다운 테스트\n\n한글 내용입니다.';
      const encoded = await encodeDocumentToUrl(content);
      const decoded = await decodeDocumentFromUrl(encoded);
      expect(decoded).toBe(content);
    });

    it('round-trips markdown with code blocks', async () => {
      const content = '```javascript\nconst x = 1;\nconsole.log(x);\n```';
      const encoded = await encodeDocumentToUrl(content);
      const decoded = await decodeDocumentFromUrl(encoded);
      expect(decoded).toBe(content);
    });

    it('round-trips large content', async () => {
      const content = '# Title\n\n' + 'Lorem ipsum dolor sit amet. '.repeat(100);
      const encoded = await encodeDocumentToUrl(content);
      const decoded = await decodeDocumentFromUrl(encoded);
      expect(decoded).toBe(content);
    });

    it('compressed output is smaller than raw base64', async () => {
      const content = 'repeat '.repeat(500);
      const encoded = await encodeDocumentToUrl(content);
      const rawBase64Length = btoa(content).length;
      // gzip should compress repetitive content significantly
      expect(encoded.length).toBeLessThan(rawBase64Length);
    });

    it('round-trips empty-ish content', async () => {
      const content = ' ';
      const encoded = await encodeDocumentToUrl(content);
      const decoded = await decodeDocumentFromUrl(encoded);
      expect(decoded).toBe(content);
    });
  });

  describe('buildDocumentShareUrl', () => {
    it('makes a link for a document of a few thousand characters', async () => {
      const result = await buildDocumentShareUrl(koreanText(3000));
      expect(result).toHaveProperty('url');
      if ('url' in result) {
        expect(new URL(result.url).searchParams.get('doc')!.length).toBeLessThanOrEqual(MAX_URL_ENCODED_LENGTH);
      }
    });

    it('reports a document too large for a link', async () => {
      expect(await buildDocumentShareUrl(koreanText(20000))).toEqual({ error: 'too_large' });
    });

    it('reports an empty document', async () => {
      expect(await buildDocumentShareUrl('  \n')).toEqual({ error: 'empty' });
    });
  });
});
