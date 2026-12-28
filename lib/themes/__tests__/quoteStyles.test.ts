import { describe, it, expect } from 'vitest';
import { presetKeys, themeElementStyles, themePresets } from '../presets';
import {
  QUOTE_PRESET_IDS, applyQuoteDensity, applyQuoteStyle, detectQuoteColor, detectQuoteDensity, detectQuoteStyle,
  quoteColorStyle, quoteFillStyle, quotePresetStyle,
} from '../quoteStyles';

const colors = themePresets.default;

describe('quote presets', () => {
  it.each(presetKeys)('are recognised, and undone by the theme default, in the %s theme', (theme) => {
    const own = themeElementStyles[theme] ?? {};
    const c = themePresets[theme];
    expect(detectQuoteStyle(own, theme, c)).toBe('theme');
    for (const id of QUOTE_PRESET_IDS) {
      const blockquote = applyQuoteStyle(id, own, theme, c);
      expect(detectQuoteStyle({ blockquote }, theme, c)).toBe(id);
      expect(applyQuoteStyle('theme', { blockquote }, theme, c)).toEqual(own.blockquote ?? {});
    }
  });

  it('keep the space around the quote', () => {
    expect(applyQuoteStyle('bar', themeElementStyles.celadon!, 'celadon', themePresets.celadon))
      .toMatchObject({ marginTop: 36, marginBottom: 36 });
  });

  it('stay recognised after changing color, background, spacing or the document font size', () => {
    let blockquote = applyQuoteStyle('box', {}, 'default', colors);
    blockquote = { ...blockquote, ...quoteColorStyle('accent', blockquote, colors) };
    expect(detectQuoteColor(blockquote, colors)).toBe('accent');
    expect(blockquote.backgroundColor).toBe('rgba(0, 102, 204, 0.1)');
    blockquote = { ...blockquote, ...quoteFillStyle(false, blockquote, colors) };
    blockquote = applyQuoteDensity('roomy', blockquote);
    expect(detectQuoteDensity(blockquote)).toBe('roomy');
    expect(detectQuoteStyle({ blockquote }, 'default', { ...colors, fontSize: 20 })).toBe('box');
    expect(detectQuoteStyle({ blockquote: quotePresetStyle('serif', colors) }, 'default', { ...colors, fontSize: 20 })).toBe('serif');
  });

  it('keep a background that is off when recolouring the line', () => {
    const bar = quotePresetStyle('bar', colors);
    expect(quoteColorStyle('ink', bar, colors).backgroundColor).toBeUndefined();
  });
});
