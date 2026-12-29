import { describe, it, expect } from 'vitest';
import { presetKeys, themeElementStyles, themePresets } from '../presets';
import {
  TABLE_PRESET_IDS, applyTableDensity, applyTableStyle, detectTableDensity, detectTableStyle,
  hasTableStripes, headerFillStyle, readableOn, stripeStyle, tablePresetStyles,
} from '../tableStyles';

const colors = themePresets.default;

describe('table presets', () => {
  it.each(presetKeys)('are recognised, and undone by the theme default, in the %s theme', (theme) => {
    const own = themeElementStyles[theme] ?? {};
    expect(detectTableStyle(own, theme, themePresets[theme])).toBe('theme');
    for (const id of TABLE_PRESET_IDS) {
      const applied = { ...own, ...applyTableStyle(id, own, theme, themePresets[theme]) };
      expect(detectTableStyle(applied, theme, themePresets[theme])).toBe(id);
      const back = { ...applied, ...applyTableStyle('theme', applied, theme, themePresets[theme]) };
      expect(back).toMatchObject(own);
      expect(detectTableStyle(back, theme, themePresets[theme])).toBe('theme');
    }
  });

  it('keep fonts, sizes and outer spacing', () => {
    const own = themeElementStyles.celadon!;
    const applied = applyTableStyle('grid', own, 'celadon', themePresets.celadon);
    expect(applied.table).toMatchObject({ fontSize: 14, marginTop: 24, marginBottom: 32 });
    expect(applied.tableHeader?.fontSize).toBe(12);
    expect(applied.tableHeader?.color).toBeUndefined();
  });

  it('take their lines from the text colour', () => {
    expect(tablePresetStyles('grid', themePresets.dark).tableCell?.borderColor).toBe('rgba(224, 224, 224, 0.25)');
  });

  it('treat an unstyled document as the theme default', () => {
    expect(detectTableStyle({}, 'default', colors)).toBe('theme');
  });

  it('drop to the base table when the theme colours have been changed', () => {
    const recoloured = { ...colors, backgroundColor: '#000000', textColor: '#ffffff' };
    expect(applyTableStyle('theme', {}, 'default', recoloured).tableHeader).toEqual({});
  });
});

describe('quick table controls', () => {
  it('change density without leaving the preset', () => {
    const grid = applyTableStyle('grid', {}, 'default', colors);
    const compact = { ...grid, ...applyTableDensity('compact', grid) };
    expect(detectTableDensity(grid)).toBe('normal');
    expect(detectTableDensity(compact)).toBe('compact');
    expect(detectTableStyle(compact, 'default', colors)).toBe('grid');
    expect(detectTableDensity({ ...compact, ...applyTableDensity('normal', compact) })).toBe('normal');
  });

  it('turn stripes on and off', () => {
    expect(hasTableStripes({})).toBe(true);
    expect(hasTableStripes({ tableEvenRow: stripeStyle(false, colors) })).toBe(false);
    expect(hasTableStripes({ tableEvenRow: stripeStyle(true, colors) })).toBe(true);
  });

  it('pick header text that reads on the fill', () => {
    expect(readableOn('#0066cc')).toBe('#ffffff');
    expect(readableOn('#c084fc')).toBe('#000000');
    expect(headerFillStyle('ink', themePresets.dark).color).toBe('#000000');
  });
});
