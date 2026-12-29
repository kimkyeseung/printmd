'use client';

import type { CSSProperties } from 'react';
import type { ElementStyle, ElementStyles, GlobalStyles, ThemePreset } from '@/types/style';
import type { Density } from '@/lib/themes/presetHelpers';
import {
  HEADER_FILLS, TABLE_PRESET_IDS, detectTableDensity, detectTableStyle, hasTableStripes,
  headerFillStyle, tableThumbnailStyles,
  type HeaderFill, type TableStyleId,
} from '@/lib/themes/tableStyles';
import { useClientDictionary } from '@/hooks/useClientLocale';
import { DensitySelect, PresetToolbar, Swatch, SwatchGroup, ToolbarToggle } from './BlockToolbarParts';

const STYLE_IDS: readonly TableStyleId[] = ['theme', ...TABLE_PRESET_IDS];

interface TableToolbarProps {
  top: number;
  right: number;
  theme: ThemePreset;
  styles: GlobalStyles;
  elementStyles: ElementStyles;
  onPresetChange: (id: TableStyleId) => void;
  onHeaderFillChange: (fill: HeaderFill) => void;
  onStripesChange: (on: boolean) => void;
  onDensityChange: (density: Density) => void;
  onOpenPanel: () => void;
  onPinnedChange: (pinned: boolean) => void;
}

function boxCss(style: ElementStyle | undefined): CSSProperties {
  return {
    backgroundColor: style?.backgroundColor,
    borderStyle: style?.borderStyle ?? 'none',
    borderWidth: style?.borderStyle && style.borderStyle !== 'none' ? style.borderWidth ?? 1 : 0,
    borderColor: style?.borderColor,
  };
}

/** A tiny table wearing the preset, on the document's own background. */
function Thumbnail({ look, styles }: { look: ElementStyles; styles: GlobalStyles }) {
  const bar = (color: string, opacity: number) => (
    <span className="mx-auto block h-[2px] w-2.5 rounded-full" style={{ backgroundColor: color, opacity }} />
  );
  return (
    <span className="block rounded p-1.5" style={{ backgroundColor: styles.backgroundColor }} aria-hidden="true">
      <table className="w-full border-collapse" style={boxCss(look.table)}>
        <tbody>
          {[0, 1, 2, 3].map((row) => (
            <tr key={row} style={row > 0 && row % 2 === 0 ? boxCss(look.tableEvenRow) : undefined}>
              {[0, 1, 2].map((col) => (
                <td key={col} className="h-2 p-0 align-middle" style={boxCss(row === 0 ? look.tableHeader : look.tableCell)}>
                  {row === 0 ? bar(look.tableHeader?.color ?? styles.textColor, 0.9) : bar(styles.textColor, 0.4)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </span>
  );
}

/** Style presets and quick adjustments for every table in the document. */
export function TableToolbar({
  top, right, theme, styles, elementStyles,
  onPresetChange, onHeaderFillChange, onStripesChange, onDensityChange, onOpenPanel, onPinnedChange,
}: TableToolbarProps) {
  const text = useClientDictionary().editor.tableToolbar;
  const headerBackground = elementStyles.tableHeader?.backgroundColor;

  return (
    <PresetToolbar
      className="table-toolbar"
      top={top}
      right={right}
      icon={(
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18M3 15h18M10 10v10" />
        </svg>
      )}
      label={text.preset}
      note={text.appliesToAll}
      ids={STYLE_IDS}
      names={text.presets}
      current={detectTableStyle(elementStyles, theme, styles)}
      thumbnail={(id) => <Thumbnail look={tableThumbnailStyles(id, theme, styles)} styles={styles} />}
      onPresetChange={onPresetChange}
      onOpenPanel={onOpenPanel}
      onPinnedChange={onPinnedChange}
    >
      <SwatchGroup label={text.headerColor}>
        {HEADER_FILLS.map((fill) => {
          const { backgroundColor } = headerFillStyle(fill, styles);
          return (
            <Swatch
              key={fill}
              label={`${text.headerColor}: ${text.headerFills[fill]}`}
              active={headerBackground === backgroundColor}
              pageColor={styles.backgroundColor}
              color={fill === 'none' ? undefined : backgroundColor}
              onClick={() => onHeaderFillChange(fill)}
            />
          );
        })}
      </SwatchGroup>
      <ToolbarToggle label={text.stripes} on={hasTableStripes(elementStyles)} onChange={onStripesChange}>
        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 4h18v4H3zM3 16h18v4H3z" />
          <path d="M3 10h18v4H3z" opacity={0.3} />
        </svg>
      </ToolbarToggle>
      <DensitySelect label={text.density} value={detectTableDensity(elementStyles)} onChange={onDensityChange} />
    </PresetToolbar>
  );
}

export default TableToolbar;
