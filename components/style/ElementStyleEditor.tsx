'use client';

import { useState, useMemo } from 'react';
import { ColorPicker } from './ColorPicker';
import { Slider } from './Slider';
import { useStyleStore, useTabsStore, useUIStore } from '@/stores';
import { FONT_OPTIONS_WITH_DEFAULT as FONT_OPTIONS } from '@/lib/fonts/constants';
import { showToast } from '@/components/ui/Toast';
import type { EditableElement, ElementStyle } from '@/types/style';
import { SPACING_DEFAULTS } from '@/lib/styles/spacingDefaults';
import { PREVIEW_WIDTH_MIN, PREVIEW_WIDTH_MAX } from '@/lib/styles/previewWidth';
import { useClientDictionary } from '@/hooks/useClientLocale';
import { CODE_THEMES, resolveCodePalette, type CodeThemeId } from '@/lib/markdown/codeThemes';
import { extractFrontmatter } from '@/lib/markdown/frontmatter';
import { getFrontmatterDefaultBackground, getFrontmatterDefaultKeyColor, getAlertDefaultColors } from '@/lib/markdown/contentStyles';
import { ALERT_TYPES, ALERT_ELEMENTS } from '@/lib/markdown/alertTypes';

/** Parts edited from another element's panel, stored as their own entries. */
const SUB_ELEMENTS: Partial<Record<EditableElement, EditableElement[]>> = {
  frontmatter: ['frontmatterKey', 'frontmatterValue'],
  table: ['tableHeader', 'tableCell', 'tableEvenRow'],
  alert: Object.values(ALERT_ELEMENTS),
};

/**
 * Default frontmatter key / value sizes relative to the page font size,
 * matching the card (0.85em) and key (0.95em) rules in contentStyles.
 */
const FRONTMATTER_VALUE_SCALE = 0.85;
const FRONTMATTER_KEY_SCALE = 0.85 * 0.95;

const ELEMENT_KEYS: EditableElement[] = [
  'page', 'frontmatter', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'paragraph', 'bulletList', 'orderedList', 'todoList', 'todoChecked',
  'blockquote', 'alert', 'hr', 'image', 'code', 'inlineCode', 'table',
];

function detectUsedElements(markdown: string): Set<EditableElement> {
  const used = new Set<EditableElement>(['page']);
  if (extractFrontmatter(markdown)) used.add('frontmatter');
  if (/^# /m.test(markdown)) used.add('h1');
  if (/^## /m.test(markdown)) used.add('h2');
  if (/^### /m.test(markdown)) used.add('h3');
  if (/^#### /m.test(markdown)) used.add('h4');
  if (/^##### /m.test(markdown)) used.add('h5');
  if (/^###### /m.test(markdown)) used.add('h6');
  if (/^[^#\-\*\d>|`!\[].*\S/m.test(markdown)) used.add('paragraph');
  if (/^[\-\*] /m.test(markdown)) used.add('bulletList');
  if (/^\d+\. /m.test(markdown)) used.add('orderedList');
  if (/^- \[[ x]\]/m.test(markdown)) used.add('todoList');
  if (/^- \[x\]/mi.test(markdown)) used.add('todoChecked');
  if (/^>/m.test(markdown)) used.add('blockquote');
  if (/^>\s*\[!(note|tip|important|warning|caution)\]/im.test(markdown)) used.add('alert');
  if (/^---/m.test(markdown) || /^\*\*\*/m.test(markdown)) used.add('hr');
  if (/!\[.*\]\(.*\)/m.test(markdown)) used.add('image');
  if (/^\s*(```|~~~)/m.test(markdown)) used.add('code');
  // Inline code: a backtick span outside fenced blocks.
  const withoutFences = markdown.replace(/^\s*(```|~~~)[\s\S]*?^\s*\1/gm, '');
  if (/`[^`\n]+`/.test(withoutFences)) used.add('inlineCode');
  if (/^\|.*\|/m.test(markdown)) used.add('table');
  return used;
}

/** Tiny sample line showing the selected code theme's colours. */
function CodeThemeSwatch({ themeId, codeBackground }: { themeId: CodeThemeId; codeBackground: string }) {
  const resolved = resolveCodePalette(themeId, codeBackground);
  if (!resolved) return null;
  const c = resolved.palette;
  return (
    <div
      className="rounded px-2 py-1.5 font-mono text-xs"
      style={{
        backgroundColor: resolved.named ? c.background : codeBackground,
        color: resolved.named ? c.foreground : undefined,
      }}
      aria-hidden="true"
    >
      <span style={{ color: c.keyword }}>const</span>{' '}
      <span style={{ color: c.title }}>greet</span> = (
      <span style={{ color: c.type }}>name</span>) =&gt;{' '}
      <span style={{ color: c.string }}>{"'hi'"}</span>;{' '}
      <span style={{ color: c.comment, fontStyle: 'italic' }}>{'// 42'}</span>
    </div>
  );
}

/** Collapsible section wrapper */
function Section({ title, defaultOpen = true, swatch, children }: {
  title: string;
  defaultOpen?: boolean;
  /** A colour dot after the title, e.g. an alert kind's accent. */
  swatch?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  // A bordered card per group: the title bar and the fields under it share one
  // outline, so it's obvious which fields belong to which group.
  return (
    <div className="overflow-hidden rounded-lg border border-[var(--ui-border)]">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 bg-[var(--ui-bg-secondary)] px-3 py-2 text-xs font-semibold uppercase text-[var(--foreground)] hover:bg-[var(--ui-bg-hover)]"
      >
        <svg
          className={`h-3 w-3 shrink-0 text-[var(--ui-text-muted)] transition-transform ${open ? 'rotate-90' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        {swatch && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: swatch }}
            aria-hidden="true"
          />
        )}
        {title}
      </button>
      {open && (
        <div className="flex flex-col gap-3 border-t border-[var(--ui-border)] px-3 py-3">
          {children}
        </div>
      )}
    </div>
  );
}

/** Label above a run of sections that belong together, e.g. an alert's common and per-kind settings. */
function GroupHeading({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-xs font-semibold text-[var(--ui-text-muted)]">{children}</p>;
}

/** Padding/Margin 4-field grid */
function SpacingGrid({
  values,
  onChange,
  max = 100,
  fields: fieldOverride,
  onFieldFocus,
  onFieldBlur,
  defaults,
  labels,
}: {
  values: { top?: number; bottom?: number; left?: number; right?: number };
  onChange: (field: string, value: number | undefined) => void;
  max?: number;
  fields?: readonly { key: 'top' | 'bottom' | 'left' | 'right'; label: string }[];
  onFieldFocus?: (field: string) => void;
  onFieldBlur?: () => void;
  defaults?: { top?: number; bottom?: number; left?: number; right?: number };
  labels?: { top: string; bottom: string; left: string; right: string };
}) {
  const fields = fieldOverride ?? [
    { key: 'top', label: labels?.top ?? 'Top' },
    { key: 'bottom', label: labels?.bottom ?? 'Bottom' },
    { key: 'left', label: labels?.left ?? 'Left' },
    { key: 'right', label: labels?.right ?? 'Right' },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-2">
      {fields.map(({ key, label }) => (
        <div key={key} className="flex flex-col gap-1">
          <label className="text-xs text-[var(--ui-text-muted)]">{label}</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              value={values[key] ?? ''}
              onChange={(e) => onChange(key, e.target.value ? Number(e.target.value) : undefined)}
              onFocus={() => onFieldFocus?.(key)}
              onBlur={() => onFieldBlur?.()}
              placeholder={String(defaults?.[key] ?? 0)}
              className="w-full rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
              min={0}
              max={max}
            />
            <span className="text-xs text-[var(--ui-text-muted)] shrink-0">px</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ElementStyleEditor() {
  // In the UI store so clicking an element in the preview selects it here.
  const selectedElement = useUIStore((state) => state.styleElement);
  const styleAlertKind = useUIStore((state) => state.styleAlertKind);
  const selectStyleElement = useUIStore((state) => state.selectStyleElement);
  const [showAll, setShowAll] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const t = useClientDictionary().stylePanel;

  const content = useTabsStore((state) => state.getActiveTab()?.content ?? '');
  const elementStyles = useStyleStore((state) => state.elementStyles);
  const customFonts = useStyleStore((state) => state.customFonts);
  const globalStyles = useStyleStore((state) => state.globalStyles);
  const updateElementStyle = useStyleStore((state) => state.updateElementStyle);
  const resetElementStyle = useStyleStore((state) => state.resetElementStyle);
  const updateGlobalStyles = useStyleStore((state) => state.updateGlobalStyles);
  const setSpacingHighlight = useUIStore((state) => state.setSpacingHighlight);

  const usedElements = useMemo(() => detectUsedElements(content), [content]);

  const elementLabels = t.elements as Record<EditableElement, string>;

  const elements = ELEMENT_KEYS.map((key) => ({ key, label: elementLabels[key] ?? key }));

  // The selected element always shows, even when picked in the preview and
  // missed by the markdown sniffing above.
  const visibleElements = showAll
    ? elements
    : elements.filter((e) => usedElements.has(e.key) || e.key === selectedElement);

  const hasHiddenElements = usedElements.size < elements.length;

  const currentStyle = elementStyles[selectedElement] || {};

  const fontWeightOptions = [
    { value: '', label: t.fontWeights.default },
    { value: '300', label: t.fontWeights.light },
    { value: '400', label: t.fontWeights.normal },
    { value: '500', label: t.fontWeights.medium },
    { value: '600', label: t.fontWeights.semiBold },
    { value: '700', label: t.fontWeights.bold },
    { value: '800', label: t.fontWeights.extraBold },
  ];

  const fontOptions = [
    ...FONT_OPTIONS,
    ...customFonts.map((f) => ({ value: f.name, label: f.name })),
  ];

  const handleStyleChange = (style: Partial<ElementStyle>) => {
    updateElementStyle(selectedElement, style);
  };

  const handleSubElementStyleChange = (element: EditableElement, style: Partial<ElementStyle>) => {
    updateElementStyle(element, style);
  };

  const selectedLabel = elements.find((e) => e.key === selectedElement)?.label ?? '';

  // Plain function: it is only used as a button's onClick, so a stable identity
  // buys nothing and the manual memo blocked the component from compiling.
  const handleReset = () => {
    if (confirmReset) {
      resetElementStyle(selectedElement);
      // The panel also edits these parts; resetting the element resets them too.
      for (const part of SUB_ELEMENTS[selectedElement] ?? []) resetElementStyle(part);
      setConfirmReset(false);
      showToast(t.elementResetComplete.replace('{{label}}', selectedLabel), 'info');
    } else {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
    }
  };

  const isNonTypographyElement = (['hr', 'image', 'table'] as EditableElement[]).includes(selectedElement);
  const isTextElement = (['paragraph', 'bulletList', 'orderedList', 'todoList', 'todoChecked', 'blockquote'] as EditableElement[]).includes(selectedElement);
  const isHeadingElement = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as EditableElement[]).includes(selectedElement);
  const isTableElement = selectedElement === 'table';
  const isCodeElement = selectedElement === 'code' || selectedElement === 'inlineCode';
  const isFrontmatter = selectedElement === 'frontmatter';
  const isAlert = selectedElement === 'alert';

  /** Colour, font, size and weight for one part of a compound element (e.g. frontmatter keys or values). */
  const renderCellTypography = (element: EditableElement, defaultColor: string, defaultSize: number) => {
    const style = elementStyles[element] || {};
    const change = (s: Partial<ElementStyle>) => handleSubElementStyleChange(element, s);
    return (
      <>
        <ColorPicker
          label={t.color}
          value={style.color || defaultColor}
          onChange={(color) => change({ color: color || undefined })}
        />
        <div className="flex flex-col gap-1">
          <label className="text-sm text-[var(--ui-text-muted)]">{t.font}</label>
          <select
            value={style.fontFamily || ''}
            onChange={(e) => change({ fontFamily: e.target.value || undefined })}
            className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
          >
            {fontOptions.map((font) => (
              <option key={font.value} value={font.value}>{font.label}</option>
            ))}
          </select>
        </div>
        <Slider
          label={t.fontSize}
          value={style.fontSize || defaultSize}
          onChange={(fontSize) => change({ fontSize })}
          min={8}
          max={32}
          unit="px"
        />
        <div className="flex flex-col gap-1">
          <label className="text-sm text-[var(--ui-text-muted)]">{t.fontWeight}</label>
          <select
            value={style.fontWeight || ''}
            onChange={(e) => change({ fontWeight: e.target.value || undefined })}
            className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
          >
            {fontWeightOptions.map((fw) => (
              <option key={fw.value} value={fw.value}>{fw.label}</option>
            ))}
          </select>
        </div>
      </>
    );
  };
  // What tinted defaults are blended over, to show them as they render.
  const pageBackground = elementStyles.page?.backgroundColor || globalStyles.backgroundColor;

  const spacingLabels = { top: t.top, bottom: t.bottom, left: t.left, right: t.right };

  return (
    <div className="flex flex-col gap-3">
      {/* Element selector */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between border-b border-[var(--ui-border)] pb-2">
          <label className="text-sm font-medium">{t.element}</label>
          {hasHiddenElements && (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showAll}
                onChange={(e) => setShowAll(e.target.checked)}
                className="accent-[var(--printmd-link-color)]"
              />
              <span className="text-xs text-[var(--ui-text-muted)]">{t.showAll}</span>
            </label>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {visibleElements.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => { selectStyleElement(key); setConfirmReset(false); }}
              // Both states keep a 1px border so selecting a chip doesn't change
              // its width and shift the chips after it.
              className={`rounded-md border px-3 py-1.5 text-sm ${
                selectedElement === key
                  ? 'border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]'
                  : 'border-[var(--ui-border)] hover:bg-[var(--ui-bg-hover)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Style controls */}
      <div className="flex flex-col gap-3 border-t border-[var(--ui-border)] pt-3">
        <h3 className="text-sm font-medium">
          {selectedLabel}
        </h3>

        {selectedElement === 'page' ? (
          <>
            <Section title={t.background}>
              <ColorPicker
                label={t.background}
                value={currentStyle.backgroundColor || '#ffffff'}
                onChange={(backgroundColor) => handleStyleChange({ backgroundColor })}
              />
            </Section>

            <Section title={t.padding}>
              <SpacingGrid
                values={globalStyles.padding}
                onChange={(field, value) =>
                  updateGlobalStyles({ padding: { ...globalStyles.padding, [field]: value ?? 0 } })
                }
                labels={spacingLabels}
                onFieldFocus={(field) => setSpacingHighlight({ element: 'page', type: 'padding', side: field as 'top' | 'bottom' | 'left' | 'right' })}
                onFieldBlur={() => setSpacingHighlight(null)}
              />
            </Section>

            <Section title={t.typography}>
              <ColorPicker
                label={t.textColor}
                value={globalStyles.textColor}
                onChange={(textColor) => updateGlobalStyles({ textColor })}
              />

              <div className="flex flex-col gap-1">
                <label className="text-sm text-[var(--ui-text-muted)]">{t.font}</label>
                <select
                  value={globalStyles.fontFamily}
                  onChange={(e) => updateGlobalStyles({ fontFamily: e.target.value })}
                  className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                >
                  {fontOptions.filter((f) => f.value !== '').map((font) => (
                    <option key={font.value} value={font.value}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </div>

              <Slider
                label={t.fontSize}
                value={globalStyles.fontSize}
                onChange={(fontSize) => updateGlobalStyles({ fontSize })}
                min={12}
                max={24}
                unit="px"
              />

              <Slider
                label={t.lineHeight}
                value={globalStyles.lineHeight}
                onChange={(lineHeight) => updateGlobalStyles({ lineHeight })}
                min={1.2}
                max={2.5}
                step={0.1}
              />
            </Section>

            <Section title={t.layout}>
              <Slider
                label={t.maxWidth}
                value={globalStyles.maxWidth}
                onChange={(maxWidth) => updateGlobalStyles({ maxWidth })}
                min={PREVIEW_WIDTH_MIN}
                max={PREVIEW_WIDTH_MAX}
                step={50}
                unit="px"
              />
            </Section>

            <Section title={t.colors}>
              <ColorPicker
                label={t.link}
                value={globalStyles.linkColor}
                onChange={(linkColor) => updateGlobalStyles({ linkColor })}
              />
              <ColorPicker
                label={t.codeBg}
                value={globalStyles.codeBackground}
                onChange={(codeBackground) => updateGlobalStyles({ codeBackground })}
              />
            </Section>
          </>
        ) : (
          <>
            {isAlert && <GroupHeading>{t.alertCommon}</GroupHeading>}

            {/* Typography (frontmatter sets it per part: keys and values) */}
            {!isNonTypographyElement && !isFrontmatter && (
              <Section title={t.typography}>
                <ColorPicker
                  label={t.color}
                  // Unset means the element inherits the page text colour.
                  value={currentStyle.color || globalStyles.textColor}
                  onChange={(color) => handleStyleChange({ color })}
                />

                <div className="flex flex-col gap-1">
                  <label className="text-sm text-[var(--ui-text-muted)]">{t.font}</label>
                  <select
                    value={currentStyle.fontFamily || ''}
                    onChange={(e) => handleStyleChange({ fontFamily: e.target.value || undefined })}
                    className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                  >
                    {fontOptions.map((font) => (
                      <option key={font.value} value={font.value}>
                        {font.label}
                      </option>
                    ))}
                  </select>
                </div>

                <Slider
                  label={t.fontSize}
                  value={currentStyle.fontSize || 16}
                  onChange={(fontSize) => handleStyleChange({ fontSize })}
                  min={8}
                  max={72}
                  unit="px"
                />

                <div className="flex flex-col gap-1">
                  <label className="text-sm text-[var(--ui-text-muted)]">{t.fontWeight}</label>
                  <select
                    value={currentStyle.fontWeight || ''}
                    onChange={(e) => handleStyleChange({ fontWeight: e.target.value || undefined })}
                    className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                  >
                    {fontWeightOptions.map((fw) => (
                      <option key={fw.value} value={fw.value}>
                        {fw.label}
                      </option>
                    ))}
                  </select>
                </div>
              </Section>
            )}

            {/* Background (an alert's is set per kind) */}
            {selectedElement !== 'image' && !isAlert && (
              <Section title={t.background}>
                <ColorPicker
                  label={selectedElement === 'hr' ? t.lineColor : t.background}
                  value={currentStyle.backgroundColor || (
                    isCodeElement ? globalStyles.codeBackground
                    : isFrontmatter ? getFrontmatterDefaultBackground(globalStyles.textColor, pageBackground)
                    : '#ffffff'
                  )}
                  onChange={(backgroundColor) => handleStyleChange({ backgroundColor })}
                />
              </Section>
            )}

            {/* Image-specific controls */}
            {selectedElement === 'image' && (
              <>
                <Section title={t.size}>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[var(--ui-text-muted)]">{t.width}</label>
                    <select
                      value={currentStyle.imageWidth || ''}
                      onChange={(e) => handleStyleChange({ imageWidth: (e.target.value || undefined) as 'auto' | '100%' | undefined })}
                      className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                    >
                      <option value="">{t.imageWidth.default}</option>
                      <option value="auto">{t.imageWidth.auto}</option>
                      <option value="100%">{t.imageWidth.full}</option>
                    </select>
                  </div>
                </Section>

                <Section title={t.border} defaultOpen={false}>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs text-[var(--ui-text-muted)]">{t.borderStyle}</label>
                      <select
                        value={currentStyle.borderStyle || ''}
                        onChange={(e) => handleStyleChange({ borderStyle: e.target.value || undefined })}
                        className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                      >
                        <option value="">{t.borderStyles.none}</option>
                        <option value="solid">{t.borderStyles.solid}</option>
                        <option value="dashed">{t.borderStyles.dashed}</option>
                        <option value="dotted">{t.borderStyles.dotted}</option>
                      </select>
                    </div>

                    <Slider
                      label={t.borderWidth}
                      value={currentStyle.borderWidth ?? 1}
                      onChange={(borderWidth) => handleStyleChange({ borderWidth })}
                      min={0}
                      max={10}
                      unit="px"
                    />

                    <ColorPicker
                      label={t.borderColor}
                      value={currentStyle.borderColor || '#d0d0d0'}
                      onChange={(borderColor) => handleStyleChange({ borderColor })}
                    />

                    <Slider
                      label={t.borderRadius}
                      value={currentStyle.borderRadius ?? 4}
                      onChange={(borderRadius) => handleStyleChange({ borderRadius })}
                      min={0}
                      max={50}
                      unit="px"
                    />
                  </div>
                </Section>
              </>
            )}

            {/* Margin (vertical margin does nothing on inline code) */}
            {selectedElement !== 'inlineCode' && (
            <Section title={t.margin}>
              <SpacingGrid
                values={{ top: currentStyle.marginTop, bottom: currentStyle.marginBottom }}
                fields={[{ key: 'top', label: t.top }, { key: 'bottom', label: t.bottom }]}
                onChange={(field, value) => {
                  if (field === 'top') handleStyleChange({ marginTop: value });
                  if (field === 'bottom') handleStyleChange({ marginBottom: value });
                }}
                max={200}
                defaults={{ top: SPACING_DEFAULTS[selectedElement].marginTop, bottom: SPACING_DEFAULTS[selectedElement].marginBottom }}
                onFieldFocus={(field) => setSpacingHighlight({ element: selectedElement, type: 'margin', side: field as 'top' | 'bottom' })}
                onFieldBlur={() => setSpacingHighlight(null)}
              />
            </Section>
            )}

            {/* Table-specific controls */}
            {isTableElement && (() => {
              const thStyle = elementStyles['tableHeader'] || {};
              const tdStyle = elementStyles['tableCell'] || {};
              return (
                <>
                  <Section title={t.table.header}>
                    <ColorPicker
                      label={t.background}
                      value={thStyle.backgroundColor || 'rgba(0,0,0,0.06)'}
                      onChange={(backgroundColor) => handleSubElementStyleChange('tableHeader', { backgroundColor })}
                    />
                    <ColorPicker
                      label={t.textColor}
                      value={thStyle.color || ''}
                      onChange={(color) => handleSubElementStyleChange('tableHeader', { color: color || undefined })}
                    />
                    <div className="flex flex-col gap-1">
                      <label className="text-sm text-[var(--ui-text-muted)]">{t.fontWeight}</label>
                      <select
                        value={thStyle.fontWeight || ''}
                        onChange={(e) => handleSubElementStyleChange('tableHeader', { fontWeight: e.target.value || undefined })}
                        className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                      >
                        {fontWeightOptions.map((fw) => (
                          <option key={fw.value} value={fw.value}>{fw.label}</option>
                        ))}
                      </select>
                    </div>
                  </Section>

                  <Section title={t.table.cell}>
                    <ColorPicker
                      label={t.background}
                      value={tdStyle.backgroundColor || ''}
                      onChange={(backgroundColor) => handleSubElementStyleChange('tableCell', { backgroundColor: backgroundColor || undefined })}
                    />
                    <ColorPicker
                      label={t.textColor}
                      value={tdStyle.color || ''}
                      onChange={(color) => handleSubElementStyleChange('tableCell', { color: color || undefined })}
                    />
                  </Section>

                  <Section title={t.table.stripedRows}>
                    {(() => {
                      const evenRowStyle = elementStyles['tableEvenRow'] || {};
                      const hasStripe = evenRowStyle.backgroundColor !== 'transparent';
                      return (
                        <div className="flex flex-col gap-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={hasStripe}
                              onChange={(e) => {
                                handleSubElementStyleChange('tableEvenRow', {
                                  backgroundColor: e.target.checked ? 'rgba(0,0,0,0.03)' : 'transparent',
                                });
                              }}
                              className="accent-[var(--printmd-link-color)]"
                            />
                            <span className="text-sm">{t.table.enableStriped}</span>
                          </label>
                          {hasStripe && (
                            <ColorPicker
                              label={t.table.evenRowColor}
                              value={evenRowStyle.backgroundColor || 'rgba(0,0,0,0.03)'}
                              onChange={(backgroundColor) => handleSubElementStyleChange('tableEvenRow', { backgroundColor })}
                            />
                          )}
                        </div>
                      );
                    })()}
                  </Section>

                  <Section title={t.border}>
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-col gap-1">
                        <label className="text-xs text-[var(--ui-text-muted)]">{t.borderStyle}</label>
                        <div className="flex gap-1" role="radiogroup">
                          {[
                            { value: 'solid', label: t.borderStyles.solid },
                            { value: 'dashed', label: t.borderStyles.dashed },
                            { value: 'dotted', label: t.borderStyles.dotted },
                            { value: 'none', label: t.borderStyles.none },
                          ].map((opt) => {
                            const active = (thStyle.borderStyle || 'solid') === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => {
                                  const v = opt.value || undefined;
                                  handleSubElementStyleChange('tableHeader', { borderStyle: v });
                                  handleSubElementStyleChange('tableCell', { borderStyle: v });
                                }}
                                className={`flex-1 rounded border px-2 py-1.5 text-xs transition-colors ${
                                  active
                                    ? 'border-[var(--printmd-link-color)] bg-[var(--ui-bg-hover)] font-medium'
                                    : 'border-[var(--ui-border)] hover:bg-[var(--ui-bg-hover)]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {thStyle.borderStyle !== 'none' && (
                        <Slider
                          label={t.borderWidth}
                          value={thStyle.borderWidth ?? 1}
                          onChange={(borderWidth) => {
                            handleSubElementStyleChange('tableHeader', { borderWidth });
                            handleSubElementStyleChange('tableCell', { borderWidth });
                          }}
                          min={0}
                          max={5}
                          unit="px"
                        />
                      )}

                      <ColorPicker
                        label={t.borderColor}
                        value={thStyle.borderColor || 'rgba(0,0,0,0.20)'}
                        onChange={(borderColor) => {
                          handleSubElementStyleChange('tableHeader', { borderColor });
                          handleSubElementStyleChange('tableCell', { borderColor });
                        }}
                      />
                    </div>
                  </Section>
                </>
              );
            })()}

            {/* Padding (frontmatter spacing lives in its cells, not the table box) */}
            {!isNonTypographyElement && !isFrontmatter && (
              <Section title={t.padding}>
                <SpacingGrid
                  values={{
                    top: currentStyle.paddingTop,
                    bottom: currentStyle.paddingBottom,
                    left: currentStyle.paddingLeft,
                    right: currentStyle.paddingRight,
                  }}
                  onChange={(field, value) => {
                    const map: Record<string, string> = { top: 'paddingTop', bottom: 'paddingBottom', left: 'paddingLeft', right: 'paddingRight' };
                    handleStyleChange({ [map[field]]: value });
                  }}
                  labels={spacingLabels}
                  fields={selectedElement === 'inlineCode'
                    ? [{ key: 'left', label: t.left }, { key: 'right', label: t.right }]
                    : undefined}
                  defaults={{
                    top: SPACING_DEFAULTS[selectedElement].paddingTop,
                    bottom: SPACING_DEFAULTS[selectedElement].paddingBottom,
                    left: SPACING_DEFAULTS[selectedElement].paddingLeft,
                    right: SPACING_DEFAULTS[selectedElement].paddingRight,
                  }}
                  onFieldFocus={(field) => setSpacingHighlight({ element: selectedElement, type: 'padding', side: field as 'top' | 'bottom' | 'left' | 'right' })}
                  onFieldBlur={() => setSpacingHighlight(null)}
                />
              </Section>
            )}

            {/* Text indent */}
            {isTextElement && (
              <Section title={t.indent} defaultOpen={false}>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={currentStyle.textIndent ?? ''}
                    onChange={(e) => handleStyleChange({ textIndent: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="0"
                    className="w-full rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                    min={0}
                    max={100}
                  />
                  <span className="text-xs text-[var(--ui-text-muted)] shrink-0">px</span>
                </div>
              </Section>
            )}

            {/* Code block / inline code / frontmatter */}
            {(isCodeElement || isFrontmatter || isAlert) && (
              <>
                {isFrontmatter && (
                  <>
                    <Section title={t.frontmatterKeys}>
                      {renderCellTypography(
                        'frontmatterKey',
                        getFrontmatterDefaultKeyColor(globalStyles.textColor, pageBackground),
                        Math.round(globalStyles.fontSize * FRONTMATTER_KEY_SCALE),
                      )}
                    </Section>
                    <Section title={t.frontmatterValues}>
                      {renderCellTypography(
                        'frontmatterValue',
                        globalStyles.textColor,
                        Math.round(globalStyles.fontSize * FRONTMATTER_VALUE_SCALE),
                      )}
                    </Section>
                  </>
                )}

                {selectedElement === 'code' && (
                <>
                <Section title={t.codeTheme}>
                  <div className="flex flex-col gap-1">
                    <select
                      value={globalStyles.codeTheme ?? 'auto'}
                      onChange={(e) => updateGlobalStyles({ codeTheme: e.target.value as CodeThemeId })}
                      className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                      aria-label={t.codeTheme}
                    >
                      <option value="auto">{t.codeThemes.auto}</option>
                      <option value="none">{t.codeThemes.none}</option>
                      <optgroup label={t.codeThemes.light}>
                        {CODE_THEMES.filter((ct) => !ct.dark).map((ct) => (
                          <option key={ct.id} value={ct.id}>{ct.label}</option>
                        ))}
                      </optgroup>
                      <optgroup label={t.codeThemes.dark}>
                        {CODE_THEMES.filter((ct) => ct.dark).map((ct) => (
                          <option key={ct.id} value={ct.id}>{ct.label}</option>
                        ))}
                      </optgroup>
                    </select>
                    <CodeThemeSwatch themeId={globalStyles.codeTheme ?? 'auto'} codeBackground={globalStyles.codeBackground} />
                    <p className="text-xs text-[var(--ui-text-muted)]">{t.codeThemeHint}</p>
                  </div>
                </Section>

                <Section title={t.codeStyle}>
                  <Slider
                    label={t.lineHeight}
                    value={currentStyle.lineHeight ?? 1.5}
                    onChange={(lineHeight) => handleStyleChange({ lineHeight })}
                    min={1.0}
                    max={2.5}
                    step={0.1}
                  />
                </Section>
                </>
                )}

                <Section title={t.border} defaultOpen={false}>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs text-[var(--ui-text-muted)]">{t.borderStyle}</label>
                      {/* Frontmatter has a border by default, so "none" must be
                          stored explicitly rather than as "unset". */}
                      <select
                        value={currentStyle.borderStyle || (isFrontmatter || isAlert ? 'solid' : '')}
                        onChange={(e) => handleStyleChange({ borderStyle: e.target.value || undefined })}
                        className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                      >
                        <option value={isFrontmatter || isAlert ? 'none' : ''}>{t.borderStyles.none}</option>
                        <option value="solid">{t.borderStyles.solid}</option>
                        <option value="dashed">{t.borderStyles.dashed}</option>
                        <option value="dotted">{t.borderStyles.dotted}</option>
                      </select>
                    </div>

                    <Slider
                      label={t.borderWidth}
                      value={currentStyle.borderWidth ?? 1}
                      onChange={(borderWidth) => handleStyleChange({ borderWidth })}
                      min={0}
                      max={5}
                      unit="px"
                    />

                    {/* An alert's border colour follows its kind; set it per kind below. */}
                    {!isAlert && (
                      <ColorPicker
                        label={t.borderColor}
                        value={currentStyle.borderColor || '#d0d0d0'}
                        onChange={(borderColor) => handleStyleChange({ borderColor })}
                      />
                    )}

                    <Slider
                      label={t.borderRadius}
                      value={currentStyle.borderRadius ?? (selectedElement === 'inlineCode' ? 3 : isFrontmatter || isAlert ? 8 : 6)}
                      onChange={(borderRadius) => handleStyleChange({ borderRadius })}
                      min={0}
                      max={24}
                      unit="px"
                    />
                  </div>
                </Section>
              </>
            )}

            {/* Alert kinds: each one's own accent, background and border colour */}
            {isAlert && (
              <>
                <GroupHeading>{t.alertVariants}</GroupHeading>
                <p className="-mt-1 text-xs text-[var(--ui-text-muted)]">{t.alertVariantHint}</p>
                {ALERT_TYPES.map((type) => {
                  const element = ALERT_ELEMENTS[type];
                  const style = elementStyles[element] || {};
                  const change = (s: Partial<ElementStyle>) => handleSubElementStyleChange(element, s);
                  const defaults = getAlertDefaultColors(type, globalStyles.textColor, pageBackground, style.color);
                  const customized = Boolean(style.color || style.backgroundColor || style.borderColor);
                  return (
                    <Section
                      // Remounts open when this kind is picked in the preview.
                      key={`${type}-${styleAlertKind === type}`}
                      title={elementLabels[element]}
                      defaultOpen={styleAlertKind === type}
                      swatch={defaults.accent}
                    >
                      <ColorPicker
                        label={t.alertAccent}
                        value={defaults.accent}
                        onChange={(color) => change({ color: color || undefined })}
                      />
                      <ColorPicker
                        label={t.background}
                        value={style.backgroundColor || defaults.background}
                        onChange={(backgroundColor) => change({ backgroundColor: backgroundColor || undefined })}
                      />
                      <ColorPicker
                        label={t.alertBorderColor}
                        value={style.borderColor || defaults.border}
                        onChange={(borderColor) => change({ borderColor: borderColor || undefined })}
                      />
                      {customized && (
                        <button
                          type="button"
                          onClick={() => resetElementStyle(element)}
                          className="self-start text-xs text-[var(--ui-text-muted)] underline hover:text-[var(--foreground)]"
                        >
                          {t.resetElement.replace('{{label}}', elementLabels[element])}
                        </button>
                      )}
                    </Section>
                  );
                })}
              </>
            )}

            {/* Border Bottom */}
            {isHeadingElement && (
              <Section title={t.borderBottom} defaultOpen={false}>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[var(--ui-text-muted)]">{t.borderStyle}</label>
                    <select
                      value={currentStyle.borderBottomStyle || ''}
                      onChange={(e) => handleStyleChange({ borderBottomStyle: e.target.value || undefined })}
                      className="rounded border border-[var(--ui-border)] bg-transparent px-2 py-1.5 text-sm"
                    >
                      <option value="">{t.borderStyles.default}</option>
                      <option value="none">{t.borderStyles.none}</option>
                      <option value="solid">{t.borderStyles.solid}</option>
                      <option value="dashed">{t.borderStyles.dashed}</option>
                      <option value="dotted">{t.borderStyles.dotted}</option>
                      <option value="double">{t.borderStyles.double}</option>
                    </select>
                  </div>

                  <Slider
                    label={t.borderWidth}
                    value={currentStyle.borderBottomWidth ?? 1}
                    onChange={(borderBottomWidth) => handleStyleChange({ borderBottomWidth })}
                    min={0}
                    max={10}
                    unit="px"
                  />

                  <ColorPicker
                    label={t.borderColor}
                    value={currentStyle.borderBottomColor || 'rgba(0,0,0,0.15)'}
                    onChange={(borderBottomColor) => handleStyleChange({ borderBottomColor })}
                  />
                </div>
              </Section>
            )}
          </>
        )}

        {/* Reset button */}
        <button
          onClick={handleReset}
          className={`mt-2 rounded border px-3 py-2 text-sm ${
            confirmReset
              ? 'border-red-300 bg-red-50 text-red-600 hover:bg-red-100'
              : 'border-[var(--ui-border)] hover:bg-[var(--ui-bg-hover)]'
          }`}
        >
          {confirmReset
            ? t.resetElementConfirm.replace('{{label}}', selectedLabel)
            : t.resetElement.replace('{{label}}', selectedLabel)
          }
        </button>
      </div>
    </div>
  );
}

export default ElementStyleEditor;
