'use client';

export interface AppErrorEntry {
  id: string;
  source: string;
  message: string;
  stack?: string;
  timestamp: string;
}

type Listener = (errors: AppErrorEntry[]) => void;

const MAX_ERRORS = 10;
let entries: AppErrorEntry[] = [];
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) {
    listener(entries);
  }
}

export function normalizeError(err: unknown): {
  message: string;
  stack?: string;
} {
  if (err instanceof Error) {
    return {
      message: err.message || err.name || 'Unexpected error',
      stack: err.stack,
    };
  }
  if (typeof err === 'string') {
    return { message: err };
  }
  try {
    return { message: JSON.stringify(err) };
  } catch {
    return { message: 'Unknown error' };
  }
}

export function reportError(source: string, err: unknown): void {
  const { message, stack } = normalizeError(err);
  const entry: AppErrorEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source,
    message,
    stack,
    timestamp: new Date().toISOString(),
  };

  // Deduplicate identical consecutive messages from the same source
  const latest = entries[0];
  if (latest && latest.source === source && latest.message === message) {
    return;
  }

  entries = [entry, ...entries].slice(0, MAX_ERRORS);
  emit();
}

export function dismissError(id: string): void {
  entries = entries.filter((e) => e.id !== id);
  emit();
}

export function clearErrors(): void {
  if (entries.length === 0) return;
  entries = [];
  emit();
}

export function getErrorsSnapshot(): AppErrorEntry[] {
  return entries;
}

export function subscribeErrors(listener: Listener): () => void {
  listeners.add(listener);
  listener(entries);
  return () => {
    listeners.delete(listener);
  };
}

export function formatErrorReport(entry: AppErrorEntry): string {
  const lines = [
    `Source: ${entry.source}`,
    `Time: ${entry.timestamp}`,
    `Message: ${entry.message}`,
  ];
  if (typeof window !== 'undefined') {
    lines.push(`URL: ${window.location.href}`);
  }
  if (entry.stack) {
    lines.push(`Stack:\n${entry.stack}`);
  }
  return lines.join('\n');
}
