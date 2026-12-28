'use client';

import type { ElementStyles, GlobalStyles, ThemePreset } from '@/types/style';
import type { Density } from '@/lib/themes/presetHelpers';
import {
  QUOTE_COLORS, QUOTE_PRESET_IDS, detectQuoteColor, detectQuoteDensity, detectQuoteStyle,
  hasQuoteFill, hasQuoteLine, quoteThumbnailStyle,
  type QuoteColor, type QuoteStyleId,
} from '@/lib/themes/quoteStyles';
import { useClientDictionary } from '@/hooks/useClientLocale';
import { DensitySelect, PresetToolbar, Swatch, SwatchGroup, ToolbarToggle } from './BlockToolbarParts';

const STYLE_IDS: readonly QuoteStyleId[] = ['theme', ...QUOTE_PRESET_IDS];

interface QuoteToolbarProps {
  top: number;
  right: number;
  theme: ThemePreset;
  styles: GlobalStyles;
  elementStyles: ElementStyles;
  onPresetChange: (id: QuoteStyleId) => void;
  onColorChange: (color: QuoteColor) => void;
  onFillChange: (on: boolean) => void;
  onDensityChange: (density: Density) => void;
  onOpenPanel: () => void;
  onPinnedChange: (pinned: boolean) => void;
}

/** A tiny quote wearing the preset, on the document's own background. */
function Thumbnail({ id, theme, styles }: { id: QuoteStyleId; theme: ThemePreset; styles: GlobalStyles }) {
  const look = quoteThumbnailStyle(id, theme, styles);
  const lined = look.borderStyle !== 'none';
  const large = (look.fontSize ?? styles.fontSize) > styles.fontSize;
  return (
    <span className="block rounded p-1.5" style={{ backgroundColor: styles.backgroundColor }} aria-hidden="true">
      <span
        className="flex h-8 flex-col justify-center gap-1 px-1.5"
        style={{
          backgroundColor: look.backgroundColor,
          borderStyle: look.borderStyle,
          borderWidth: lined ? Math.min(look.borderWidth ?? 1, 3) : 0,
          borderColor: look.borderColor,
          borderRadius: look.borderRadius ? 3 : 0,
          paddingLeft: id === 'indent' ? 12 : undefined,
          color: look.color ?? styles.textColor,
        }}
      >
        {large ? (
          <span className="text-center text-base leading-none" style={{ fontFamily: look.fontFamily }}>“ ”</span>
        ) : (
          <>
            <span className="block h-[2px] w-full rounded-full bg-current opacity-50" />
            <span className="block h-[2px] w-2/3 rounded-full bg-current opacity-50" />
          </>
        )}
      </span>
    </span>
  );
}

/** Style presets and quick adjustments for every quote in the document. */
export function QuoteToolbar({
  top, right, theme, styles, elementStyles,
  onPresetChange, onColorChange, onFillChange, onDensityChange, onOpenPanel, onPinnedChange,
}: QuoteToolbarProps) {
  const text = useClientDictionary().editor.quoteToolbar;
  const quote = elementStyles.blockquote;
  const color = detectQuoteColor(quote, styles);
  const filled = hasQuoteFill(quote);

  return (
    <PresetToolbar
      className="quote-toolbar"
      top={top}
      right={right}
      icon={(
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5v14M10 8h10M10 12h10M10 16h6" />
        </svg>
      )}
      label={text.preset}
      note={text.appliesToAll}
      ids={STYLE_IDS}
      names={text.presets}
      current={detectQuoteStyle(elementStyles, theme, styles)}
      thumbnail={(id) => <Thumbnail id={id} theme={theme} styles={styles} />}
      onPresetChange={onPresetChange}
      onOpenPanel={onOpenPanel}
      onPinnedChange={onPinnedChange}
    >
      <SwatchGroup label={text.color}>
        {QUOTE_COLORS.map((c) => (
          <Swatch
            key={c}
            label={`${text.color}: ${text.colors[c]}`}
            active={color === c}
            // With neither a line nor a background there is nothing to colour.
            disabled={!filled && !hasQuoteLine(quote)}
            pageColor={styles.backgroundColor}
            color={c === 'accent' ? styles.linkColor : styles.textColor}
            onClick={() => onColorChange(c)}
          />
        ))}
      </SwatchGroup>
      <ToolbarToggle label={text.fill} on={filled} onChange={onFillChange}>
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" opacity={0.35} />
          <path d="M7 9h10v2H7zM7 13h6v2H7z" />
        </svg>
      </ToolbarToggle>
      <DensitySelect label={text.density} value={detectQuoteDensity(quote)} onChange={onDensityChange} />
    </PresetToolbar>
  );
}

export default QuoteToolbar;
