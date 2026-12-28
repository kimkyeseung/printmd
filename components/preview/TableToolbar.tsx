'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ElementStyle, ElementStyles, GlobalStyles, ThemePreset } from '@/types/style';
import {
  HEADER_FILLS, TABLE_PRESET_IDS, detectTableDensity, detectTableStyle, hasTableStripes,
  headerFillStyle, tableThumbnailStyles,
  type HeaderFill, type TableDensity, type TableStyleId,
} from '@/lib/themes/tableStyles';
import { useClientDictionary } from '@/hooks/useClientLocale';

/** The toolbar's height, for placing it above the table. */
export const TABLE_TOOLBAR_HEIGHT = 34;
/** Room the preset menu needs above the toolbar to open upwards. */
const MENU_ROOM = 190;

const STYLE_IDS: readonly TableStyleId[] = ['theme', ...TABLE_PRESET_IDS];

interface TableToolbarProps {
  /** Top-right corner of the toolbar, in the preview container's coordinates. */
  top: number;
  right: number;
  theme: ThemePreset;
  styles: GlobalStyles;
  elementStyles: ElementStyles;
  onPresetChange: (id: TableStyleId) => void;
  onHeaderFillChange: (fill: HeaderFill) => void;
  onStripesChange: (on: boolean) => void;
  onDensityChange: (density: TableDensity) => void;
  onOpenPanel: () => void;
  /** Keeps the toolbar up while one of its menus is open. */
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

const buttonClass =
  'flex h-7 items-center justify-center rounded text-xs text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--printmd-link-color)]';

/**
 * Controls that float over a hovered table in the preview: style presets and
 * the few adjustments made most often. They change every table in the
 * document. Lives outside the rendered article, so it never reaches print or
 * PDF output.
 */
export function TableToolbar({
  top,
  right,
  theme,
  styles,
  elementStyles,
  onPresetChange,
  onHeaderFillChange,
  onStripesChange,
  onDensityChange,
  onOpenPanel,
  onPinnedChange,
}: TableToolbarProps) {
  const text = useClientDictionary().editor.tableToolbar;
  const rootRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<'up' | 'down' | null>(null);

  const current = detectTableStyle(elementStyles, theme, styles);
  const density = detectTableDensity(elementStyles);
  const striped = hasTableStripes(elementStyles);
  const headerBackground = elementStyles.tableHeader?.backgroundColor;

  const toggleMenu = () => {
    if (menu) {
      setMenu(null);
      onPinnedChange(false);
      return;
    }
    const root = rootRef.current;
    const container = root?.closest('.preview-container');
    const room = root && container ? root.getBoundingClientRect().top - container.getBoundingClientRect().top : 0;
    // Upwards when it fits, so the table being styled stays in view.
    setMenu(room > MENU_ROOM ? 'up' : 'down');
    onPinnedChange(true);
  };

  useEffect(() => {
    if (!menu) return;
    const close = () => {
      setMenu(null);
      onPinnedChange(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menu, onPinnedChange]);

  // Taken down with its menu open (the table was deleted): don't stay pinned.
  useEffect(() => () => onPinnedChange(false), [onPinnedChange]);

  return (
    <div
      ref={rootRef}
      className="table-toolbar absolute z-20 flex items-center gap-0.5 whitespace-nowrap rounded-md border border-[var(--ui-border)] bg-[var(--background)] p-0.5 shadow-sm"
      style={{ top, left: right, height: TABLE_TOOLBAR_HEIGHT, transform: 'translateX(-100%)' }}
      // An open dropdown's popup sits outside the toolbar, so the pointer
      // "leaves" while choosing.
      onFocus={(e) => { if (e.target.tagName === 'SELECT') onPinnedChange(true); }}
      onBlur={(e) => { if (e.target.tagName === 'SELECT' && !menu) onPinnedChange(false); }}
      // Keep the preview's double-click-to-edit from firing through the toolbar.
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={toggleMenu}
        className={`${buttonClass} gap-1 px-1.5`}
        aria-expanded={menu !== null}
        aria-label={text.preset}
        title={text.preset}
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18M3 15h18M10 10v10" />
        </svg>
        {current ? text.presets[current] : text.custom}
        <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
        </svg>
      </button>

      <span className="mx-0.5 h-4 w-px bg-[var(--ui-border)]" aria-hidden="true" />

      {/* Touch screens have no room for these at a finger's size; "More" leads to them. */}
      <span className="hidden items-center gap-1 px-1 md:pointer-fine:flex" role="group" aria-label={text.headerColor}>
        {HEADER_FILLS.map((fill) => {
          const { backgroundColor } = headerFillStyle(fill, styles);
          const active = headerBackground === backgroundColor;
          return (
            <button
              key={fill}
              type="button"
              onClick={() => onHeaderFillChange(fill)}
              aria-pressed={active}
              aria-label={`${text.headerColor}: ${text.headerFills[fill]}`}
              title={`${text.headerColor}: ${text.headerFills[fill]}`}
              className={`h-4 w-4 overflow-hidden rounded-full border border-[var(--ui-border-hover)] ${
                active ? 'ring-2 ring-[var(--printmd-link-color)] ring-offset-1 ring-offset-[var(--background)]' : ''
              }`}
              style={{ backgroundColor: styles.backgroundColor }}
            >
              <span
                className="block h-full w-full"
                style={fill === 'none'
                  ? { background: 'linear-gradient(to top right, transparent 45%, #e5484d 45%, #e5484d 55%, transparent 55%)' }
                  : { backgroundColor }}
              />
            </button>
          );
        })}
      </span>

      <button
        type="button"
        onClick={() => onStripesChange(!striped)}
        className={`${buttonClass} w-7 max-md:hidden pointer-coarse:hidden ${striped ? 'bg-[var(--ui-bg-hover)] text-[var(--foreground)]' : ''}`}
        aria-pressed={striped}
        aria-label={text.stripes}
        title={text.stripes}
      >
        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 4h18v4H3zM3 16h18v4H3z" />
          <path d="M3 10h18v4H3z" opacity={0.3} />
        </svg>
      </button>

      <select
        value={density ?? 'custom'}
        onChange={(e) => {
          onDensityChange(e.target.value as TableDensity);
          e.target.blur();
        }}
        className={`${buttonClass} cursor-pointer bg-transparent pl-1.5 pr-1`}
        aria-label={text.density}
        title={text.density}
      >
        {density === null && <option value="custom" disabled>{text.custom}</option>}
        <option value="compact">{text.densities.compact}</option>
        <option value="normal">{text.densities.normal}</option>
        <option value="roomy">{text.densities.roomy}</option>
      </select>

      <span className="mx-0.5 h-4 w-px bg-[var(--ui-border)]" aria-hidden="true" />

      <button type="button" onClick={onOpenPanel} className={`${buttonClass} px-1.5`} title={text.moreHint}>
        {text.more}
      </button>

      {menu && (
        <div
          className={`absolute right-0 w-[300px] max-w-[85vw] whitespace-normal rounded-md border border-[var(--ui-border)] bg-[var(--background)] p-2 shadow-lg ${
            menu === 'up' ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          <div className="grid grid-cols-4 gap-1" role="group" aria-label={text.preset}>
            {STYLE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={current === id}
                onClick={() => onPresetChange(id)}
                className={`flex flex-col items-stretch justify-start rounded border p-1 text-center text-[11px] leading-tight hover:bg-[var(--ui-bg-hover)] ${
                  current === id ? 'border-[var(--printmd-link-color)]' : 'border-transparent'
                }`}
              >
                <Thumbnail look={tableThumbnailStyles(id, theme, styles)} styles={styles} />
                <span className="mt-1 block break-keep">{text.presets[id]}</span>
              </button>
            ))}
          </div>
          <p className="mt-1.5 px-1 text-[11px] text-[var(--ui-text-muted)]">{text.appliesToAll}</p>
        </div>
      )}
    </div>
  );
}

export default TableToolbar;
