'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DENSITIES, type Density } from '@/lib/themes/presetHelpers';
import { useClientDictionary } from '@/hooks/useClientLocale';

/** Height of a toolbar that sits above its block. */
export const BLOCK_TOOLBAR_HEIGHT = 34;
/** Room the preset menu needs above the toolbar to open upwards. */
const MENU_ROOM = 190;

export const toolbarButtonClass =
  'flex h-7 items-center justify-center rounded text-xs text-[var(--ui-text-muted)] hover:bg-[var(--ui-bg-hover)] hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--printmd-link-color)]';

export const ToolbarDivider = () => (
  <span className="mx-0.5 h-4 w-px shrink-0 bg-[var(--ui-border)]" aria-hidden="true" />
);

/** Opens the style panel on the block's element, for everything a toolbar leaves out. */
export function EditStyleButton({ onClick }: { onClick: () => void }) {
  const label = useClientDictionary().editor.editStyle;
  return (
    <button type="button" onClick={onClick} className={`${toolbarButtonClass} min-w-7 gap-1 px-1.5`} aria-label={label} title={label}>
      <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </svg>
      <span className="whitespace-nowrap max-md:hidden pointer-coarse:hidden">{label}</span>
    </button>
  );
}

interface SwatchProps {
  label: string;
  active: boolean;
  disabled?: boolean;
  /** Shown behind a see-through colour. */
  pageColor: string;
  /** Undefined draws a "none" slash. */
  color?: string;
  onClick: () => void;
}

export function Swatch({ label, active, disabled, pageColor, color, onClick }: SwatchProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`h-4 w-4 overflow-hidden rounded-full border border-[var(--ui-border-hover)] disabled:cursor-default disabled:opacity-30 ${
        active && !disabled ? 'ring-2 ring-[var(--printmd-link-color)] ring-offset-1 ring-offset-[var(--background)]' : ''
      }`}
      style={{ backgroundColor: pageColor }}
    >
      <span
        className="block h-full w-full"
        style={color === undefined
          ? { background: 'linear-gradient(to top right, transparent 45%, #e5484d 45%, #e5484d 55%, transparent 55%)' }
          : { backgroundColor: color }}
      />
    </button>
  );
}

/** Touch screens have no room for swatches at a finger's size; the style panel has them. */
export function SwatchGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="hidden items-center gap-1 px-1 md:pointer-fine:flex" role="group" aria-label={label}>
      {children}
    </span>
  );
}

interface ToggleProps {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}

export function ToolbarToggle({ label, on, onChange, children }: ToggleProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className={`${toolbarButtonClass} w-7 max-md:hidden pointer-coarse:hidden ${on ? 'bg-[var(--ui-bg-hover)] text-[var(--foreground)]' : ''}`}
      aria-pressed={on}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

interface DensitySelectProps {
  label: string;
  value: Density | null;
  onChange: (density: Density) => void;
}

export function DensitySelect({ label, value, onChange }: DensitySelectProps) {
  const { densities, custom } = useClientDictionary().editor.blockToolbar;
  return (
    <select
      value={value ?? 'custom'}
      onChange={(e) => {
        onChange(e.target.value as Density);
        e.target.blur();
      }}
      className={`${toolbarButtonClass} cursor-pointer bg-transparent pl-1.5 pr-1`}
      aria-label={label}
      title={label}
    >
      {value === null && <option value="custom" disabled>{custom}</option>}
      {DENSITIES.map((d) => <option key={d} value={d}>{densities[d]}</option>)}
    </select>
  );
}

interface PresetToolbarProps<Id extends string> {
  /** Marks this toolbar for useHoveredBlock. */
  className: string;
  /** Top-right corner of the toolbar, in the preview container's coordinates. */
  top: number;
  right: number;
  icon: ReactNode;
  label: string;
  /** Says what a preset applies to, under the menu. */
  note: string;
  ids: readonly Id[];
  names: Record<Id, string>;
  /** Null once the look is no longer any preset's. */
  current: Id | null;
  thumbnail: (id: Id) => ReactNode;
  onPresetChange: (id: Id) => void;
  onOpenPanel: () => void;
  /** Keeps the toolbar up while one of its menus is open. */
  onPinnedChange: (pinned: boolean) => void;
  /** The quick adjustments. */
  children: ReactNode;
}

/**
 * A toolbar floating above a hovered block in the preview: a menu of style
 * presets, a few quick adjustments and the way to the style panel. It lives
 * outside the rendered article, so it never reaches print or PDF output.
 */
export function PresetToolbar<Id extends string>({
  className, top, right, icon, label, note, ids, names, current, thumbnail,
  onPresetChange, onOpenPanel, onPinnedChange, children,
}: PresetToolbarProps<Id>) {
  const { custom } = useClientDictionary().editor.blockToolbar;
  const rootRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<'up' | 'down' | null>(null);

  const toggleMenu = () => {
    if (menu) {
      setMenu(null);
      onPinnedChange(false);
      return;
    }
    const root = rootRef.current;
    const container = root?.closest('.preview-container');
    const room = root && container ? root.getBoundingClientRect().top - container.getBoundingClientRect().top : 0;
    // Upwards when it fits, so the block being styled stays in view.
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

  // Taken down with its menu open (the block was deleted): don't stay pinned.
  useEffect(() => () => onPinnedChange(false), [onPinnedChange]);

  return (
    <div
      ref={rootRef}
      className={`${className} absolute z-20 flex items-center gap-0.5 whitespace-nowrap rounded-md border border-[var(--ui-border)] bg-[var(--background)] p-0.5 shadow-sm`}
      style={{ top, left: right, height: BLOCK_TOOLBAR_HEIGHT, transform: 'translateX(-100%)' }}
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
        className={`${toolbarButtonClass} gap-1 px-1.5`}
        aria-expanded={menu !== null}
        aria-label={label}
        title={label}
      >
        {icon}
        {current ? names[current] : custom}
        <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <ToolbarDivider />
      {children}
      <ToolbarDivider />
      <EditStyleButton onClick={onOpenPanel} />

      {menu && (
        <div
          className={`absolute right-0 w-[300px] max-w-[85vw] whitespace-normal rounded-md border border-[var(--ui-border)] bg-[var(--background)] p-2 shadow-lg ${
            menu === 'up' ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          <div className="grid grid-cols-4 gap-1" role="group" aria-label={label}>
            {ids.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={current === id}
                onClick={() => onPresetChange(id)}
                className={`flex flex-col items-stretch justify-start rounded border p-1 text-center text-[11px] leading-tight hover:bg-[var(--ui-bg-hover)] ${
                  current === id ? 'border-[var(--printmd-link-color)]' : 'border-transparent'
                }`}
              >
                {thumbnail(id)}
                <span className="mt-1 block break-keep">{names[id]}</span>
              </button>
            ))}
          </div>
          <p className="mt-1.5 px-1 text-[11px] text-[var(--ui-text-muted)]">{note}</p>
        </div>
      )}
    </div>
  );
}
