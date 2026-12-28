import type { GlobalStyles, ThemePreset } from './style';

export interface ThemeDefinition {
  name: string;
  description: string;
  styles: GlobalStyles;
}

export type ThemePresets = Record<ThemePreset, ThemeDefinition>;

export interface ThemeSelectorProps {
  currentTheme: ThemePreset;
  onSelect: (theme: ThemePreset) => void;
}

/** @deprecated Use getThemeNames(locale) instead */
export const THEME_NAMES: Record<ThemePreset, string> = {
  default: 'Default',
  dark: 'Dark',
  document: 'Document',
  blog: 'Blog',
  minimal: 'Minimal',
  sepia: 'Sepia',
  ocean: 'Ocean',
  forest: 'Forest',
  sunset: 'Sunset',
  newspaper: 'Newspaper',
  academic: 'Academic',
  notebook: 'Notebook',
  terminal: 'Terminal',
  elegant: 'Elegant',
  pastel: 'Pastel',
  celadon: 'Celadon',
};
