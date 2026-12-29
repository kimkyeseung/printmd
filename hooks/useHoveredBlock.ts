import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** Grace period for moving the pointer from a block onto its toolbar. */
const HIDE_DELAY = 150;

/** A block under the pointer, with its toolbar's corner in the container's coordinates. */
export interface HoveredBlock {
  line: number;
  top: number;
  right: number;
}

interface HoveredBlockOptions {
  articleRef: RefObject<HTMLElement | null>;
  containerRef: RefObject<HTMLElement | null>;
  /** Blocks that get a toolbar; each carries `data-line`. */
  selector: string;
  /** Blocks inside one that have a toolbar of their own, which goes first. */
  except?: string;
  /** Matches the toolbar itself, which may reach outside its block. */
  toolbarSelector: string;
  /** Where the toolbar's top-right corner goes. Must be a stable function. */
  place: (block: DOMRect, container: HTMLElement) => { top: number; right: number };
}

/**
 * Which block of a kind the pointer is on, for a toolbar floating over it.
 *
 * Hover is decided by pointer position, not enter/leave events. A toolbar
 * sits on top of its block, so enter/leave saw "left the block" whenever
 * the pointer reached the toolbar; if the toolbar then hid, the block was
 * under the pointer again and it reappeared, over and over. Checking whether
 * the pointer is inside the block's box or on the toolbar has no such
 * ordering to get wrong.
 */
export function useHoveredBlock({ articleRef, containerRef, selector, except, toolbarSelector, place }: HoveredBlockOptions) {
  const [hovered, setHovered] = useState<HoveredBlock | null>(null);
  const pinned = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  }, []);

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) return;
    hideTimer.current = setTimeout(() => {
      hideTimer.current = null;
      if (!pinned.current) setHovered(null);
    }, HIDE_DELAY);
  }, []);

  useEffect(() => cancelHide, [cancelHide]);

  const findBlock = useCallback(
    (line: number) => articleRef.current?.querySelector<HTMLElement>(`${selector}[data-line="${line}"]`) ?? null,
    [articleRef, selector],
  );

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const article = articleRef.current;
    const container = containerRef.current;
    if (!article || !container) return;
    const target = e.target as HTMLElement;

    if (hovered && target.closest?.(toolbarSelector)) {
      cancelHide();
      return;
    }

    if (except && target.closest?.(except)) {
      scheduleHide();
      return;
    }

    const inside = (el: Element | null) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };

    let block: Element | null = null;
    if (hovered) {
      const current = findBlock(hovered.line);
      if (inside(current)) block = current;
    }
    block ??= target.closest?.(`${selector}[data-line]`) ?? null;
    if (!block || !article.contains(block)) {
      scheduleHide();
      return;
    }

    // An open menu belongs to the block it was opened on.
    cancelHide();
    if (pinned.current) return;
    const line = parseInt(block.getAttribute('data-line') ?? '', 10);
    if (isNaN(line)) return;
    const next = { line, ...place(block.getBoundingClientRect(), container) };
    setHovered((prev) =>
      prev && prev.line === next.line && prev.top === next.top && prev.right === next.right ? prev : next,
    );
  }, [articleRef, containerRef, selector, except, toolbarSelector, place, hovered, findBlock, cancelHide, scheduleHide]);

  /** Follow the block on the same source line after a re-render, or let go if it's gone. */
  const reanchor = useCallback(() => {
    setHovered((prev) => {
      if (!prev) return prev;
      const block = findBlock(prev.line);
      const container = containerRef.current;
      if (!block || !container) return null;
      const next = place(block.getBoundingClientRect(), container);
      return next.top === prev.top && next.right === prev.right ? prev : { line: prev.line, ...next };
    });
  }, [containerRef, findBlock, place]);

  /** Keeps the toolbar up while one of its menus is open. */
  const setPinned = useCallback((value: boolean) => {
    pinned.current = value;
    if (!value) scheduleHide();
  }, [scheduleHide]);

  return { hovered, onPointerMove, scheduleHide, reanchor, setPinned };
}
