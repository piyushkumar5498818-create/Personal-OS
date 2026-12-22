'use client';

import { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';

interface ToastProps {
  open: boolean;
  message: string;
  tone?: 'info' | 'error';
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  durationMs?: number;
}

export function Toast({
  open,
  message,
  tone = 'info',
  actionLabel = 'Undo',
  onAction,
  onDismiss,
  durationMs = 5000,
}: ToastProps) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!open || paused) return;
    const id = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(id);
  }, [open, paused, durationMs, onDismiss]);

  if (!open) return null;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      style={{
        zIndex: 'var(--z-toast)',
        boxShadow: 'var(--shadow-floating)',
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`kt-sheet-enter fixed right-3 bottom-20 left-3 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-[12px] md:top-auto md:right-5 md:bottom-10 md:left-auto md:min-w-[300px] ${
        tone === 'error'
          ? 'border-[var(--danger)]/60 bg-[var(--bg-surface)] text-[var(--danger)]'
          : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text)]'
      }`}
    >
      <span className="truncate">{message}</span>
      <div className="flex shrink-0 items-center gap-1.5">
        {onAction ? (
          <Button variant="secondary" size="sm" onClick={onAction}>
            <RotateCcw className="h-3 w-3 stroke-[1.5]" />
            <span>{actionLabel}</span>
          </Button>
        ) : null}
        <IconButton aria-label="Dismiss notification" title="Dismiss" onClick={onDismiss}>
          <X className="h-3.5 w-3.5 stroke-[1.5]" />
        </IconButton>
      </div>
    </div>
  );
}
