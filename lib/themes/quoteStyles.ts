import type { ElementStyle, ElementStyles, GlobalStyles, ThemePreset } from '@/types/style';
import {
  detectDensity, ink, isPadding, padding, pickStyle, themeStylesFor, translucent,
  type Density, type DocumentColors,
} from './presetHelpers';

export type QuotePresetId = 'bar' | 'box' | 'lines' | 'tinted' | 'serif' | 'indent';
export const QUOTE_PRESET_IDS: readonly QuotePresetId[] = ['bar', 'box', 'lines', 'tinted', 'serif', 'indent'];
/** 'theme' is the document theme's own quote. */
export type QuoteStyleId = 'theme' | QuotePresetId;

type QuoteColors = DocumentColors & Pick<GlobalStyles, 'fontSize'>;

/** The space around the quote belongs to the document; a preset decides the rest. */
const isLook = (key: keyof ElementStyle) => key !== 'marginTop' && key !== 'marginBottom';
/** Changed by the toolbar or with the document, so they don't make a preset "custom". */
const ADJUSTABLE: readonly (keyof ElementStyle)[] = ['backgroundColor', 'borderColor', 'fontSize'];

const SERIF = '"Noto Serif KR", "Nanum Myeongjo", AppleMyungjo, Batang, Georgia, serif';

const DENSITY_PADDING: Record<Density, ElementStyle> = {
  compact: padding(4, 12),
  // The base stylesheet's own padding, which scales with the text.
  normal: {},
  roomy: padding(12, 28),
};

export type QuoteColor = 'ink' | 'accent';
export const QUOTE_COLORS: readonly QuoteColor[] = ['ink', 'accent'];

const lineColor = (color: QuoteColor, colors: DocumentColors) =>
  color === 'accent' ? colors.linkColor : ink(colors, 0.3);
const fillColor = (color: QuoteColor, colors: DocumentColors) =>
  color === 'accent' ? translucent(colors.linkColor, 0.1) : ink(colors, 0.05);

export function quotePresetStyle(id: QuotePresetId, colors: QuoteColors): ElementStyle {
  const inkLine = lineColor('ink', colors);
  const accentLine = lineColor('accent', colors);
  switch (id) {
    case 'bar':
      return { borderStyle: 'none none none solid', borderWidth: 4, borderColor: accentLine, backgroundColor: 'transparent' };
    case 'box':
      return { borderStyle: 'solid', borderWidth: 1, borderColor: inkLine, borderRadius: 6, backgroundColor: fillColor('ink', colors) };
    case 'lines':
      return { borderStyle: 'solid none', borderWidth: 1, borderColor: inkLine, backgroundColor: 'transparent' };
    case 'tinted':
      return { borderStyle: 'none', borderColor: accentLine, borderRadius: 6, backgroundColor: fillColor('accent', colors) };
    case 'serif':
      return {
        borderStyle: 'none', borderColor: inkLine, backgroundColor: 'transparent',
        fontFamily: SERIF, fontSize: Math.round(colors.fontSize * 1.3), lineHeight: 1.7,
      };
    case 'indent':
      return { borderStyle: 'none', borderColor: inkLine, borderRadius: 0, backgroundColor: 'transparent', ...DENSITY_PADDING.roomy };
  }
}

/** The quote's style after switching to `id`, to store as it is. */
export function applyQuoteStyle(
  id: QuoteStyleId, current: ElementStyles, theme: ThemePreset, colors: QuoteColors,
): ElementStyle {
  const look = id === 'theme' ? themeStylesFor(theme, colors).blockquote : quotePresetStyle(id, colors);
  return { ...pickStyle(current.blockquote, (key) => !isLook(key)), ...pickStyle(look, isLook) };
}

/** Which preset the quotes wear now, or null once adjusted beyond the toolbar. */
export function detectQuoteStyle(
  current: ElementStyles, theme: ThemePreset, colors: QuoteColors,
): QuoteStyleId | null {
  const signature = (style: ElementStyle | undefined) =>
    JSON.stringify(Object.entries(
      pickStyle(style, (key) => isLook(key) && !isPadding(key) && !ADJUSTABLE.includes(key)),
    ).sort(([a], [b]) => (a < b ? -1 : 1)));
  const now = signature(current.blockquote);
  if (now === signature(undefined) || now === signature(themeStylesFor(theme, colors).blockquote)) return 'theme';
  return QUOTE_PRESET_IDS.find((id) => signature(quotePresetStyle(id, colors)) === now) ?? null;
}

/** The look filled in, for a thumbnail outside the document's stylesheet. */
export function quoteThumbnailStyle(id: QuoteStyleId, theme: ThemePreset, colors: QuoteColors): ElementStyle {
  const look = id === 'theme' ? themeStylesFor(theme, colors).blockquote : quotePresetStyle(id, colors);
  return {
    borderStyle: 'none none none solid', borderWidth: 4, borderColor: ink(colors, 0.25), backgroundColor: ink(colors, 0.04),
    ...look,
  };
}

export const hasQuoteFill = (style: ElementStyle | undefined) => style?.backgroundColor !== 'transparent';
/** The base stylesheet draws a bar, so only an explicit 'none' has no line. */
export const hasQuoteLine = (style: ElementStyle | undefined) => style?.borderStyle !== 'none';

export const detectQuoteColor = (style: ElementStyle | undefined, colors: DocumentColors): QuoteColor =>
  style?.borderColor === colors.linkColor ? 'accent' : 'ink';

/** The line in `color`, and the background with it if there is one. */
export function quoteColorStyle(color: QuoteColor, current: ElementStyle | undefined, colors: DocumentColors): ElementStyle {
  return {
    borderColor: lineColor(color, colors),
    ...(hasQuoteFill(current) ? { backgroundColor: fillColor(color, colors) } : {}),
  };
}

export const quoteFillStyle = (on: boolean, current: ElementStyle | undefined, colors: DocumentColors): ElementStyle => ({
  backgroundColor: on ? fillColor(detectQuoteColor(current, colors), colors) : 'transparent',
});

export const detectQuoteDensity = (style: ElementStyle | undefined) => detectDensity(style, DENSITY_PADDING);

export const applyQuoteDensity = (density: Density, style: ElementStyle | undefined): ElementStyle => ({
  ...pickStyle(style, (key) => !isPadding(key)), ...DENSITY_PADDING[density],
});
