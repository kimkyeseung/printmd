'use client';

import { memo } from 'react';

/** A box in the preview container's scroll coordinates. */
interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

type Sides = [top: number, right: number, bottom: number, left: number];

export interface InspectGeometry {
  /** Border box of the inspected node. */
  border: Box;
  margin: Sides;
  borderWidth: Sides;
  padding: Sides;
  label: string;
}

/**
 * Measure `node` the way a browser inspector shows it, in the coordinates of
 * `container` (the scrolling preview), so the overlay can sit inside it.
 */
export function measureInspectGeometry(node: HTMLElement, container: HTMLElement, label: string): InspectGeometry {
  const c = container.getBoundingClientRect();
  const r = node.getBoundingClientRect();
  const cs = getComputedStyle(node);
  const px = (v: string) => Math.max(0, parseFloat(v) || 0);
  const sides = (prop: string, suffix = ''): Sides =>
    (['top', 'right', 'bottom', 'left'] as const).map((s) => px(cs.getPropertyValue(`${prop}-${s}${suffix}`))) as Sides;
  return {
    border: {
      top: r.top - c.top + container.scrollTop,
      left: r.left - c.left + container.scrollLeft,
      width: r.width,
      height: r.height,
    },
    margin: sides('margin'),
    borderWidth: sides('border', '-width'),
    padding: sides('padding'),
    label: `${label}  ${Math.round(r.width)} × ${Math.round(r.height)}`,
  };
}

// Chrome DevTools' box-model colours.
const MARGIN = 'rgba(246, 178, 107, 0.66)';
const BORDER = 'rgba(255, 229, 153, 0.66)';
const PADDING = 'rgba(147, 196, 125, 0.55)';
const CONTENT = 'rgba(111, 168, 220, 0.66)';

/** Each ring drawn as a border of the given widths, so the layers don't overlap. */
function Ring({ box, widths, color, fill }: { box: Box; widths: Sides; color: string; fill?: string }) {
  return (
    <div
      style={{
        position: 'absolute',
        top: box.top,
        left: box.left,
        width: Math.max(0, box.width),
        height: Math.max(0, box.height),
        boxSizing: 'border-box',
        borderStyle: 'solid',
        borderColor: color,
        borderWidth: widths.map((w) => `${w}px`).join(' '),
        backgroundColor: fill,
      }}
    />
  );
}

function inset(box: Box, [t, r, b, l]: Sides): Box {
  return { top: box.top + t, left: box.left + l, width: box.width - l - r, height: box.height - t - b };
}

function outset(box: Box, [t, r, b, l]: Sides): Box {
  return { top: box.top - t, left: box.left - l, width: box.width + l + r, height: box.height + t + b };
}

/** Hover highlight over the preview while the style panel is open, like a browser inspector. */
export const InspectOverlay = memo(function InspectOverlay({ geometry }: { geometry: InspectGeometry }) {
  const { border, margin, borderWidth, padding, label } = geometry;
  const paddingBox = inset(border, borderWidth);
  const contentBox = inset(paddingBox, padding);
  const marginBox = outset(border, margin);
  // The label sits above the element, or inside its top when there's no room.
  const labelTop = marginBox.top >= 26 ? marginBox.top - 24 : border.top + 2;

  return (
    <div className="inspect-overlay" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40 }}>
      <Ring box={marginBox} widths={margin} color={MARGIN} />
      <Ring box={border} widths={borderWidth} color={BORDER} />
      <Ring box={paddingBox} widths={padding} color={PADDING} />
      <Ring box={contentBox} widths={[0, 0, 0, 0]} color="transparent" fill={CONTENT} />
      <div
        style={{
          position: 'absolute',
          top: labelTop,
          left: Math.max(4, border.left),
          padding: '2px 6px',
          borderRadius: 3,
          backgroundColor: '#1e293b',
          color: '#f8fafc',
          font: '500 11px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          whiteSpace: 'pre',
          boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
        }}
      >
        {label}
      </div>
    </div>
  );
});
