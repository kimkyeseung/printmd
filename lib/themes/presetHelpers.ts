import type { ElementStyle, ElementStyles, GlobalStyles, ThemePreset } from '@/types/style';
import { themeElementStyles, themePresets } from './presets';

/** The document colours element presets are drawn in. */
export type DocumentColors = Pick<GlobalStyles, 'textColor' | 'backgroundColor' | 'linkColor'>;
export type Rgb = [number, number, number];

export function parseRgb(color: string): Rgb | null {
  const value = color.trim();
  const hex = value.match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (hex) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join('') : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
  }
  const rgb = value.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}

/** `color` at `alpha`, over whatever is behind it. */
export function translucent(color: string, alpha: number): string {
  const [r, g, b] = parseRgb(color) ?? [0, 0, 0];
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** The document's text colour at `alpha`, so lines and fills suit any theme. */
export const ink = (colors: DocumentColors, alpha: number) => translucent(colors.textColor, alpha);

/**
 * The document theme's own element styles. A document recoloured since the
 * theme was picked (or a loaded custom style) no longer suits that theme's
 * colours, so it gets none: the base stylesheet follows the text colour.
 */
export function themeStylesFor(theme: ThemePreset, colors: DocumentColors): ElementStyles {
  const preset = themePresets[theme];
  const unchanged = preset?.textColor === colors.textColor && preset.backgroundColor === colors.backgroundColor;
  return unchanged ? (themeElementStyles[theme] ?? {}) : {};
}

/** The set properties of `style` that `keep` lets through. */
export function pickStyle(style: ElementStyle | undefined, keep: (key: keyof ElementStyle) => boolean): ElementStyle {
  return Object.fromEntries(
    Object.entries(style ?? {}).filter(([key, value]) => value !== undefined && keep(key as keyof ElementStyle)),
  );
}

/** Whether any element looks different from how the document's theme sets it. */
export function hasModifiedElements(current: ElementStyles, theme: ThemePreset): boolean {
  const signature = (style: ElementStyle | undefined) =>
    JSON.stringify(Object.entries(pickStyle(style, () => true)).sort(([a], [b]) => (a < b ? -1 : 1)));
  const own = themeElementStyles[theme] ?? {};
  const elements = new Set([...Object.keys(own), ...Object.keys(current)]) as Set<keyof ElementStyles>;
  return [...elements].some((element) => {
    const now = signature(current[element]);
    // A new or reset document stores no element styles: the base stylesheet
    // is the default theme's look.
    if (theme === 'default' && now === signature(undefined)) return false;
    return now !== signature(own[element]);
  });
}

export const PADDING_KEYS: readonly (keyof ElementStyle)[] = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];
export const isPadding = (key: keyof ElementStyle) => PADDING_KEYS.includes(key);

export const padding = (block: number, inline: number): ElementStyle => ({
  paddingTop: block, paddingRight: inline, paddingBottom: block, paddingLeft: inline,
});

export type Density = 'compact' | 'normal' | 'roomy';
export const DENSITIES: readonly Density[] = ['compact', 'normal', 'roomy'];

/** Which of `paddings` the style has, or null for spacing set by hand. */
export function detectDensity(style: ElementStyle | undefined, paddings: Record<Density, ElementStyle>): Density | null {
  return DENSITIES.find((d) => PADDING_KEYS.every((key) => style?.[key] === paddings[d][key])) ?? null;
}
