import type { DiffStats } from '@/types/history';

/** "+12 −3", lines added and removed. */
export function DiffStatsText({ stats, className = '' }: { stats: DiffStats; className?: string }) {
  return (
    <span className={`whitespace-nowrap tabular-nums ${className}`}>
      <span className="text-[var(--diff-gutter-add,#1a7f37)]">+{stats.added}</span>{' '}
      <span className="text-[var(--diff-gutter-del,#cf222e)]">−{stats.removed}</span>
    </span>
  );
}
