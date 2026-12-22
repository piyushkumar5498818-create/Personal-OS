'use client';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`kt-skeleton-shimmer rounded-[var(--radius-sm)] bg-[var(--bg-raised)] ${className}`}
    />
  );
}

export function CaptureListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading captures"
      aria-busy="true"
      className="flex h-full min-h-0 flex-col gap-3 p-3"
    >
      <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3">
        <Skeleton className="h-5 w-28" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
      <Skeleton className="h-11 w-full rounded-[var(--radius-md)]" />
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-[260px_1fr]">
        <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-3/4" />
        </div>
        <div className="hidden space-y-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5 md:block">
          <Skeleton className="h-7 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}
