'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, X } from 'lucide-react';
import {
  clearErrors,
  dismissError,
  formatErrorReport,
  reportError,
  subscribeErrors,
  type AppErrorEntry,
} from '@/lib/errors/error-bus';

export function ErrorToast() {
  const [errors, setErrors] = useState<AppErrorEntry[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeErrors(setErrors);

    function handleWindowError(event: ErrorEvent) {
      reportError('Runtime', event.error ?? event.message);
    }

    function handleUnhandledRejection(event: PromiseRejectionEvent) {
      reportError('Unhandled Promise', event.reason);
    }

    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      unsubscribe();
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  if (errors.length === 0) return null;

  const latest = errors[0];

  function handleCopy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(formatErrorReport(latest)).then(() => {
      setCopiedId(latest.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === latest.id ? null : prev));
      }, 1500);
    });
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-3 bottom-24 z-50 w-[min(24rem,calc(100vw-1.5rem))] border border-[var(--accent-terracotta)]/75 bg-[var(--bg-canvas)] p-3 md:right-4 md:bottom-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--accent-terracotta)]" />
          <span className="truncate font-mono text-[11px] font-medium text-[var(--accent-terracotta)]">
            {latest.source}
            {errors.length > 1 ? ` (+${errors.length - 1} more)` : ''}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            title="Copy error report"
            aria-label="Copy error report"
            className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            {copiedId === latest.id ? (
              <Check className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
            ) : (
              <Copy className="h-3.5 w-3.5 stroke-[1.5]" />
            )}
          </button>
          <button
            type="button"
            onClick={() =>
              errors.length > 1 ? clearErrors() : dismissError(latest.id)
            }
            title={errors.length > 1 ? 'Clear all errors' : 'Dismiss error'}
            aria-label="Dismiss error"
            className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </div>
      </div>

      <p className="mt-1.5 line-clamp-3 font-mono text-[11px] leading-relaxed text-[var(--ink-primary)]">
        {latest.message}
      </p>
    </div>
  );
}
