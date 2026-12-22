'use client';

import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-6 py-10 text-center">
      <h2 className="font-serif text-[20px] font-medium text-[var(--text)]">
        {title}
      </h2>
      <p className="mt-1.5 max-w-sm text-[14px] text-[var(--text-muted)]">
        {description}
      </p>
      {actionLabel && onAction ? (
        <Button variant="primary" size="md" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
