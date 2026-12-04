import { pickLocale } from '../config';

describe('pickLocale', () => {
  it('keeps the language picked in the switcher', () => {
    expect(pickLocale('ja', ['ko-KR', 'en'])).toBe('ja');
  });

  it('ignores a picked value that is not a locale', () => {
    expect(pickLocale('fr', ['ko-KR'])).toBe('ko');
  });

  it('takes the first browser language it has, by primary subtag', () => {
    expect(pickLocale(undefined, ['fr-FR', 'de', 'zh-TW', 'ko'])).toBe('zh');
    expect(pickLocale(null, [' KO-kr '])).toBe('ko');
  });

  it('falls back to English', () => {
    expect(pickLocale(undefined, [])).toBe('en');
    expect(pickLocale(undefined, ['', 'fr'])).toBe('en');
  });
});
