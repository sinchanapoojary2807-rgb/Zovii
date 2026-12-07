import React from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Skeleton } from '../ui/Card';
import { EmptyState, ErrorState } from '../feedback/States';
import { Button } from '../ui/Button';

export function FilterBar({ search, onSearchChange, searchPlaceholder = 'Search...', children, rightSlot }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 flex-1">
        {onSearchChange && (
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full min-h-[40px] rounded-[6px] border border-border bg-white pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-ink focus:outline-none"
            />
          </div>
        )}
        {children}
      </div>
      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil((total || 0) / pageSize));
  if (total <= pageSize) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-ink-muted">
      <span>
        Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="px-2 font-medium text-ink">
          Page {page} of {totalPages}
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/**
 * Responsive DataTable: renders a clean semantic table on md+ screens
 * and accessible stacked cards on mobile (< md).
 */
export function DataTable({
  columns,
  rows,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or creating a new record.',
  emptyActionLabel,
  onEmptyAction,
  keyField = 'id',
}) {
  if (loading) {
    return (
      <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (!rows || rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return (
    <>
      {/* Desktop / Tablet table */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-border bg-surface shadow-subtle">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-muted/60 text-xs font-medium uppercase tracking-wide text-ink-muted">
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-3 ${col.headerClassName || ''}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row[keyField]} className="hover:bg-canvas/60 transition-colors">
                {columns.map((col) => (
                  <td key={col.key} className={`px-4 py-3 align-middle ${col.cellClassName || ''}`}>
                    {col.render ? col.render(row) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div key={row[keyField]} className="rounded-lg border border-border bg-surface p-4 shadow-subtle space-y-2">
            {columns.map((col) => (
              <div key={col.key} className="flex items-start justify-between gap-3 text-sm">
                <span className="text-xs font-medium text-ink-muted">{col.label}</span>
                <div className="text-right text-ink">{col.render ? col.render(row) : row[col.key] ?? '—'}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
