import { locales } from '@/lib/i18n/config';
import { editorLocale, offlineShellUrl } from '../offline';

describe('editorLocale', () => {
  it('names the locale of an editor page', () => {
    expect(editorLocale('/ko')).toBe('ko');
    expect(editorLocale('/en/')).toBe('en');
  });

  it('is null for every other page', () => {
    expect(editorLocale('/')).toBeNull();
    expect(editorLocale('/ko/blog')).toBeNull();
    expect(editorLocale('/ko/guide/')).toBeNull();
    expect(editorLocale('/fr')).toBeNull();
    expect(editorLocale('/~offline')).toBeNull();
  });
});

describe('offlineShellUrl', () => {
  it('fetches the editor page itself, under a URL of its own', () => {
    for (const locale of locales) {
      const url = new URL(offlineShellUrl(locale), 'https://printmd.app');
      expect(editorLocale(url.pathname)).toBe(locale);
      expect(url.search).not.toBe('');
    }
  });
});
