import { describe, expect, it } from 'vitest';
import { hasModifiedElements } from '../presetHelpers';
import { presetKeys, themeElementStyles, themePresets } from '../presets';
import { applyQuoteStyle } from '../quoteStyles';
import { applyTableStyle } from '../tableStyles';

describe('hasModifiedElements', () => {
  it('is false for a new or reset document', () => {
    expect(hasModifiedElements({}, 'default')).toBe(false);
  });

  it.each(presetKeys)('is false right after choosing %s', (theme) => {
    expect(hasModifiedElements({ ...themeElementStyles[theme] }, theme)).toBe(false);
  });

  it('is true once an element is changed', () => {
    expect(hasModifiedElements({ h1: { color: '#ff0000' } }, 'default')).toBe(true);
    expect(hasModifiedElements({ ...themeElementStyles.dark, h6: { fontSize: 20 } }, 'dark')).toBe(true);
  });

  it('is true when a theme other than the default loses its element styles', () => {
    expect(hasModifiedElements({}, 'dark')).toBe(true);
  });

  it.each(['default', 'dark', 'celadon'] as const)('is false again after going back to the look of %s from the toolbars', (theme) => {
    const colors = themePresets[theme];
    for (const start of theme === 'default' ? [{}, { ...themeElementStyles.default }] : [{ ...themeElementStyles[theme] }]) {
      const tables = { ...start, ...applyTableStyle('solidHeader', start, theme, colors) };
      const both = { ...tables, blockquote: applyQuoteStyle('box', tables, theme, colors) };
      expect(hasModifiedElements(both, theme)).toBe(true);
      const back = { ...both, ...applyTableStyle('theme', both, theme, colors) };
      back.blockquote = applyQuoteStyle('theme', both, theme, colors);
      expect(hasModifiedElements(back, theme)).toBe(false);
    }
  });
});
