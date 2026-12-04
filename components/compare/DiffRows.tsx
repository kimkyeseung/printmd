'use client';

import { memo } from 'react';
import { format } from '@/lib/i18n/appStrings';
import type { Line, Row } from '@/lib/diff/rows';

/** A row of the comparison, or a run of unchanged rows folded away. */
export type DiffItem =
  | { type: 'row'; row: Row; index: number }
  | { type: 'fold'; start: number; count: number };

interface Words {
  srAdded: string;
  srRemoved: string;
  unchangedLines: string;
}

interface DiffRowsProps {
  items: DiffItem[];
  mode: 'split' | 'unified';
  /** Rows of the change being looked at: [start, end). */
  current: [number, number] | null;
  onExpand: (start: number) => void;
  words: Words;
}

/** A line's text, its changed words marked when the line was paired with another. */
function LineText({ line, side, words }: { line: Line; side: 'add' | 'del' | 'equal'; words: Words }) {
  if (!line.parts || side === 'equal') return <span className="diff-text">{line.text}</span>;
  return (
    <span className="diff-text">
      {line.parts.map((part, i) => {
        if (part.kind === 'add') {
          return (
            <ins key={i}>
              <span className="sr-only">{words.srAdded}</span>
              {part.text}
            </ins>
          );
        }
        if (part.kind === 'del') {
          return (
            <del key={i}>
              <span className="sr-only">{words.srRemoved}</span>
              {part.text}
            </del>
          );
        }
        return <span key={i}>{part.text}</span>;
      })}
    </span>
  );
}

function Cell({ line, side, words }: { line: Line | undefined; side: 'add' | 'del' | 'equal'; words: Words }) {
  if (!line) return <div className="diff-cell diff-cell--empty" />;
  const sign = side === 'add' ? '+' : side === 'del' ? '−' : '';
  return (
    <div className={`diff-cell ${side === 'equal' ? '' : `diff-cell--${side}`}`}>
      <span className="diff-sign" aria-hidden="true">{sign}</span>
      <LineText line={line} side={side} words={words} />
    </div>
  );
}

function LineNo({ line, side }: { line: Line | undefined; side: 'add' | 'del' | 'equal' }) {
  if (!line) return <div className="diff-no diff-no--empty" />;
  return <div className={`diff-no ${side === 'equal' ? '' : `diff-no--${side}`}`}>{line.no}</div>;
}

function inRange(index: number, range: [number, number] | null): boolean {
  return !!range && index >= range[0] && index < range[1];
}

function Fold({ start, count, onExpand, words }: { start: number; count: number; onExpand: (start: number) => void; words: Words }) {
  return (
    <button type="button" className="diff-fold" onClick={() => onExpand(start)}>
      ⋯ {format(words.unchangedLines, { count: String(count) })}
    </button>
  );
}

/**
 * Side by side: each row holds a line from each side, so long lines wrap
 * without the sides drifting apart and one scrollbar serves both.
 */
export const SplitDiffRows = memo(function SplitDiffRows({ items, current, onExpand, words }: Omit<DiffRowsProps, 'mode'>) {
  return (
    <div className="diff-view">
      {items.map((item) => {
        if (item.type === 'fold') {
          return <Fold key={`f${item.start}`} start={item.start} count={item.count} onExpand={onExpand} words={words} />;
        }
        const { row, index } = item;
        const left = row.kind === 'add' ? undefined : row.left;
        const right = row.kind === 'del' ? undefined : row.right;
        const leftSide = row.kind === 'equal' ? 'equal' : 'del';
        const rightSide = row.kind === 'equal' ? 'equal' : 'add';
        return (
          <div
            key={index}
           
            data-row={index}
            className={`diff-row diff-row--split ${inRange(index, current) ? 'diff-row--current' : ''}`}
          >
            <LineNo line={left} side={leftSide} />
            <Cell line={left} side={leftSide} words={words} />
            <LineNo line={right} side={rightSide} />
            <Cell line={right} side={rightSide} words={words} />
          </div>
        );
      })}
    </div>
  );
});

/** One column: removed lines, then the lines that replaced them. */
export const UnifiedDiffRows = memo(function UnifiedDiffRows({ items, current, onExpand, words }: Omit<DiffRowsProps, 'mode'>) {
  return (
    <div className="diff-view">
      {items.map((item) => {
        if (item.type === 'fold') {
          return <Fold key={`f${item.start}`} start={item.start} count={item.count} onExpand={onExpand} words={words} />;
        }
        const { row, index } = item;
        const currentClass = inRange(index, current) ? 'diff-row--current' : '';
        if (row.kind === 'equal') {
          return (
            <div key={index} data-row={index} className={`diff-row diff-row--unified ${currentClass}`}>
              <LineNo line={row.left} side="equal" />
              <LineNo line={row.right} side="equal" />
              <Cell line={row.right} side="equal" words={words} />
            </div>
          );
        }
        const removed = row.kind === 'add' ? undefined : row.left;
        const added = row.kind === 'del' ? undefined : row.right;
        return (
          <div key={index} data-row={index}>
            {removed && (
              <div className={`diff-row diff-row--unified ${currentClass}`}>
                <LineNo line={removed} side="del" />
                <div className="diff-no diff-no--del" />
                <Cell line={removed} side="del" words={words} />
              </div>
            )}
            {added && (
              <div className={`diff-row diff-row--unified ${currentClass}`}>
                <div className="diff-no diff-no--add" />
                <LineNo line={added} side="add" />
                <Cell line={added} side="add" words={words} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});
