import { afterEach, describe, expect, it } from 'vitest';
import { setSegmenterForTests, tokenize } from '../tokenize';

afterEach(() => setSegmenterForTests(undefined));

describe('tokenize', () => {
  it('gives back the text exactly when joined', () => {
    for (const text of ['로그인 화면 개선 및 접근성 점검', 'Hello, world!  Two  spaces.', '今日は良い天気です。']) {
      expect(tokenize(text).join('')).toBe(text);
    }
  });

  it('splits Korean at spaces and keeps the spaces as tokens', () => {
    expect(tokenize('결제 오류 수정')).toEqual(['결제', ' ', '오류', ' ', '수정']);
  });

  it('splits Japanese, which has no spaces, into more than one word', () => {
    expect(tokenize('今日は良い天気です').length).toBeGreaterThan(1);
  });

  it('falls back to splitting on spaces and punctuation without Intl.Segmenter', () => {
    setSegmenterForTests(null);
    expect(tokenize('a, b')).toEqual(['a', ',', ' ', 'b']);
    expect(tokenize('결제 오류')).toEqual(['결제', ' ', '오류']);
  });

  it('returns nothing for an empty string', () => {
    expect(tokenize('')).toEqual([]);
  });
});
