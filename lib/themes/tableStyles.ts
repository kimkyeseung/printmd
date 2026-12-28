import type { ElementStyle, ElementStyles, GlobalStyles, ThemePreset } from '@/types/style';
import { themeElementStyles, themePresets } from './presets';

/** The element styles that make up a table's look. */
const TABLE_ELEMENTS = ['table', 'tableHeader', 'tableCell', 'tableEvenRow'] as const;

/**
 * Properties a table preset decides. Anything else (fonts, sizes, the space
 * around the table) belongs to the document and survives a preset change.
 */
const LOOK_KEYS: readonly (keyof ElementStyle)[] = [
  'color', 'backgroundColor', 'fontWeight',
  'borderStyle', 'borderWidth', 'borderColor',
  'borderBottomStyle', 'borderBottomWidth', 'borderBottomColor',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
];
/** Cell spacing is chosen on its own, so it doesn't make a preset "custom". */
const PADDING_KEYS: readonly (keyof ElementStyle)[] = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];

export type TablePresetId = 'grid' | 'lines' | 'report' | 'striped' | 'solidHeader' | 'airy';
export const TABLE_PRESET_IDS: readonly TablePresetId[] = ['grid', 'lines', 'report', 'striped', 'solidHeader', 'airy'];
/** 'theme' is the document theme's own table. */
export type TableStyleId = 'theme' | TablePresetId;

type TableColors = Pick<GlobalStyles, 'textColor' | 'backgroundColor' | 'linkColor'>;
type Rgb = [number, number, number];

function parseRgb(color: string): Rgb | null {
  const value = color.trim();
  const hex = value.match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (hex) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join('') : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
  }
  const rgb = value.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}

/** The document's text colour at `alpha`, so lines and fills suit any theme. */
function ink(colors: TableColors, alpha: number): string {
  const [r, g, b] = parseRgb(colors.textColor) ?? [0, 0, 0];
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** Black or white, whichever reads better on `background`. */
export function readableOn(background: string): string {
  const rgb = parseRgb(background);
  if (!rgb) return '#ffffff';
  const l = luminance(rgb);
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#ffffff' : '#000000';
}

const padding = (block: number, inline: number): ElementStyle => ({
  paddingTop: block, paddingRight: inline, paddingBottom: block, paddingLeft: inline,
});

export type TableDensity = 'compact' | 'normal' | 'roomy';
const DENSITY_PADDING: Record<TableDensity, ElementStyle> = {
  compact: padding(4, 10),
  // The base stylesheet's own padding, which scales with the text.
  normal: {},
  roomy: padding(14, 18),
};

/** A preset's look, in colours taken from the document. */
export function tablePresetStyles(id: TablePresetId, colors: TableColors): ElementStyles {
  const none: ElementStyle = { borderStyle: 'none' };
  const below = (borderWidth: number, alpha: number): ElementStyle => ({
    borderStyle: 'none none solid', borderWidth, borderColor: ink(colors, alpha),
  });
  const plain: ElementStyle = { backgroundColor: 'transparent' };

  switch (id) {
    case 'grid': {
      const box: ElementStyle = { borderStyle: 'solid', borderWidth: 1, borderColor: ink(colors, 0.25) };
      return {
        table: none,
        tableHeader: { ...box, backgroundColor: ink(colors, 0.07), fontWeight: '600' },
        tableCell: box,
        tableEvenRow: plain,
      };
    }
    case 'lines':
      return {
        table: none,
        tableHeader: { ...below(2, 0.5), ...plain, fontWeight: '600' },
        tableCell: below(1, 0.18),
        tableEvenRow: plain,
      };
    case 'report':
      return {
        table: { borderStyle: 'solid none', borderWidth: 2, borderColor: ink(colors, 0.9) },
        tableHeader: { ...below(1, 0.9), ...plain, fontWeight: '700' },
        tableCell: none,
        tableEvenRow: plain,
      };
    case 'striped':
      return {
        table: none,
        tableHeader: { ...none, backgroundColor: ink(colors, 0.14), fontWeight: '600' },
        tableCell: none,
        tableEvenRow: { backgroundColor: ink(colors, 0.06) },
      };
    case 'solidHeader':
      return {
        table: none,
        tableHeader: {
          ...none, backgroundColor: colors.linkColor, color: readableOn(colors.linkColor), fontWeight: '600',
        },
        tableCell: below(1, 0.18),
        tableEvenRow: plain,
      };
    case 'airy':
      return {
        table: none,
        tableHeader: { ...below(1, 0.5), ...plain, ...DENSITY_PADDING.roomy, fontWeight: '600' },
        tableCell: { ...none, ...DENSITY_PADDING.roomy },
        tableEvenRow: plain,
      };
  }
}

/** The base stylesheet's table (contentStyles), for drawing it in a thumbnail. */
function baseLook(colors: TableColors): ElementStyles {
  const box: ElementStyle = { borderStyle: 'solid', borderWidth: 1, borderColor: ink(colors, 0.2) };
  return {
    table: { borderStyle: 'none' },
    tableHeader: { ...box, backgroundColor: ink(colors, 0.06), fontWeight: '600' },
    tableCell: box,
    tableEvenRow: { backgroundColor: ink(colors, 0.03) },
  };
}

/**
 * The document theme's own table. A document recoloured since the theme was
 * picked (or a loaded custom style) no longer suits that theme's colours, so
 * it gets the base table, which follows the text colour.
 */
function themeTableStyles(theme: ThemePreset, colors: TableColors): ElementStyles {
  const preset = themePresets[theme];
  const unchanged = preset?.textColor === colors.textColor && preset.backgroundColor === colors.backgroundColor;
  return unchanged ? (themeElementStyles[theme] ?? {}) : {};
}

function pick(style: ElementStyle | undefined, keep: (key: keyof ElementStyle) => boolean): ElementStyle {
  return Object.fromEntries(
    Object.entries(style ?? {}).filter(([key, value]) => value !== undefined && keep(key as keyof ElementStyle)),
  );
}
const isLook = (key: keyof ElementStyle) => LOOK_KEYS.includes(key);

/** The table elements of `current` after switching to `id`, to store as they are. */
export function applyTableStyle(
  id: TableStyleId,
  current: ElementStyles,
  theme: ThemePreset,
  colors: TableColors,
): ElementStyles {
  const look = id === 'theme' ? themeTableStyles(theme, colors) : tablePresetStyles(id, colors);
  const next: ElementStyles = {};
  for (const element of TABLE_ELEMENTS) {
    next[element] = { ...pick(current[element], (key) => !isLook(key)), ...pick(look[element], isLook) };
  }
  return next;
}

/** Which preset the tables wear now, or null once adjusted by hand. */
export function detectTableStyle(
  current: ElementStyles,
  theme: ThemePreset,
  colors: TableColors,
): TableStyleId | null {
  const signature = (styles: ElementStyles) =>
    JSON.stringify(TABLE_ELEMENTS.map((element) => {
      const look = pick(styles[element], (key) => isLook(key) && !PADDING_KEYS.includes(key));
      return Object.entries(look).sort(([a], [b]) => (a < b ? -1 : 1));
    }));
  const now = signature(current);
  // No table styles at all (a new document) is the base look of the theme.
  if (now === signature({}) || now === signature(themeTableStyles(theme, colors))) return 'theme';
  return TABLE_PRESET_IDS.find((id) => signature(tablePresetStyles(id, colors)) === now) ?? null;
}

/** Every table element's look filled in, for a thumbnail outside the document's stylesheet. */
export function tableThumbnailStyles(id: TableStyleId, theme: ThemePreset, colors: TableColors): ElementStyles {
  const look = id === 'theme' ? themeTableStyles(theme, colors) : tablePresetStyles(id, colors);
  const base = baseLook(colors);
  return Object.fromEntries(TABLE_ELEMENTS.map((element) => [element, { ...base[element], ...look[element] }]));
}

export function detectTableDensity(current: ElementStyles): TableDensity | null {
  const now = pick(current.tableCell, (key) => PADDING_KEYS.includes(key));
  const same = (other: ElementStyle) => PADDING_KEYS.every((key) => now[key] === other[key]);
  return (Object.keys(DENSITY_PADDING) as TableDensity[]).find((d) => same(DENSITY_PADDING[d])) ?? null;
}

export function applyTableDensity(density: TableDensity, current: ElementStyles): ElementStyles {
  const next: ElementStyles = {};
  for (const element of ['tableHeader', 'tableCell'] as const) {
    next[element] = { ...pick(current[element], (key) => !PADDING_KEYS.includes(key)), ...DENSITY_PADDING[density] };
  }
  return next;
}

export type HeaderFill = 'none' | 'tint' | 'accent' | 'ink';
export const HEADER_FILLS: readonly HeaderFill[] = ['none', 'tint', 'accent', 'ink'];

/** A header background with a text colour that reads on it. */
export function headerFillStyle(fill: HeaderFill, colors: TableColors): ElementStyle {
  switch (fill) {
    case 'none': return { backgroundColor: 'transparent', color: undefined };
    case 'tint': return { backgroundColor: ink(colors, 0.1), color: undefined };
    case 'accent': return { backgroundColor: colors.linkColor, color: readableOn(colors.linkColor) };
    case 'ink': return { backgroundColor: colors.textColor, color: readableOn(colors.textColor) };
  }
}

export const hasTableStripes = (current: ElementStyles) => current.tableEvenRow?.backgroundColor !== 'transparent';

export const stripeStyle = (on: boolean, colors: TableColors): ElementStyle => ({
  backgroundColor: on ? ink(colors, 0.06) : 'transparent',
});
