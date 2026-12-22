'use client';

import { AlertTriangle, Cloud, CloudOff, RefreshCw } from 'lucide-react';

export type SyncChipState = 'local-only' | 'synced' | 'syncing' | 'error';

interface StatusChipProps {
  state: SyncChipState;
  pendingCount?: number;
  className?: string;
}

export function StatusChip({
  state,
  pendingCount = 0,
  className = '',
}: StatusChipProps) {
  const label =
    state === 'synced'
      ? 'Synced'
      : state === 'syncing'
        ? 'Syncing'
        : state === 'error'
          ? 'Sync error'
          : 'Local only';

  const toneClass =
    state === 'synced'
      ? 'text-[var(--success)]'
      : state === 'syncing'
        ? 'text-[var(--warning)] animate-pulse'
        : state === 'error'
          ? 'text-[var(--danger)]'
          : 'text-[var(--text-muted)]';

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 font-mono text-[12px] ${toneClass} ${className}`}
    >
      {state === 'synced' ? (
        <Cloud className="h-3.5 w-3.5 stroke-[1.5]" />
      ) : state === 'syncing' ? (
        <RefreshCw className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
      ) : state === 'error' ? (
        <AlertTriangle className="h-3.5 w-3.5 stroke-[1.5]" />
      ) : (
        <CloudOff className="h-3.5 w-3.5 stroke-[1.5]" />
      )}
      <span>{label}</span>
      {pendingCount > 0 ? (
        <span className="text-[var(--text-muted)]">· {pendingCount} pending</span>
      ) : null}
    </span>
  );
}
