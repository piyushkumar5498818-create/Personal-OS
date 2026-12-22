'use client';

import type { KeyboardEvent, ReactNode } from 'react';

interface ListRowProps {
  selected?: boolean;
  onActivate?: () => void;
  onDelete?: () => void;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function ListRow({
  selected = false,
  onActivate,
  onDelete,
  actions,
  children,
  className = '',
}: ListRowProps) {
  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onActivate?.();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && onDelete) {
      e.preventDefault();
      onDelete();
    }
  }

  return (
    <div
      role="listitem"
      tabIndex={0}
      onClick={onActivate}
      onKeyDown={handleKeyDown}
      className={`kt-row-enter group flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border px-[var(--row-px)] py-[var(--row-py)] transition-colors duration-[var(--motion-fast)] ${
        selected
          ? 'border-[var(--accent)] bg-[var(--bg-raised)]'
          : 'border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg-raised)]'
      } ${className}`}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {actions ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity duration-[var(--motion-fast)] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
}
