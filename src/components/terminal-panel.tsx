'use client';

import { ArrowUpRight, PanelBottom, Terminal, Trash2, X } from 'lucide-react';

export interface TerminalOutputPayload {
  ok?: boolean;
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  compileError?: string;
  runtime?: string;
  durationMs?: number;
  error?: string;
  language?: string;
}

interface TerminalPanelProps {
  output: TerminalOutputPayload | null;
  running: boolean;
  stdinText: string;
  onStdinChange: (next: string) => void;
  onClear: () => void;
  mode: 'docked' | 'tab';
  onToggleMode: () => void;
  onClose?: () => void;
}

export function TerminalPanel({
  output,
  running,
  stdinText,
  onStdinChange,
  onClear,
  mode,
  onToggleMode,
  onClose,
}: TerminalPanelProps) {
  const hasError = Boolean(
    output && (!output.ok || output.error || output.compileError)
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-canvas)]">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px]">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
            <Terminal className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
            <span>Terminal</span>
          </span>

          {running ? (
            <span className="text-[var(--accent-gold)]">Running...</span>
          ) : output ? (
            <>
              <span
                className={
                  hasError
                    ? 'text-[var(--accent-terracotta)]'
                    : 'text-[var(--accent-sage)]'
                }
              >
                {output.compileError
                  ? 'Compile Error'
                  : output.error
                    ? 'Error'
                    : `Exit ${output.exitCode ?? 0}`}
              </span>
              {output.runtime ? (
                <span className="truncate text-[var(--ink-muted)]">
                  {output.runtime}
                </span>
              ) : null}
              {output.durationMs !== undefined ? (
                <span className="shrink-0 text-[var(--ink-muted)]">
                  {output.durationMs}ms
                </span>
              ) : null}
            </>
          ) : (
            <span className="text-[var(--ink-muted)]">
              Ready (C, C++, Python, JS)
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleMode}
            title={
              mode === 'docked'
                ? 'Open Terminal as Editor Tab'
                : 'Dock Terminal below editor'
            }
            className="inline-flex h-6 items-center gap-1 border border-transparent px-2 text-[10px] text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            {mode === 'docked' ? (
              <>
                <ArrowUpRight className="h-3 w-3 stroke-[1.5]" />
                <span>Open as Tab</span>
              </>
            ) : (
              <>
                <PanelBottom className="h-3 w-3 stroke-[1.5]" />
                <span>Dock Below</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClear}
            title="Clear terminal output"
            aria-label="Clear terminal output"
            className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
          >
            <Trash2 className="h-3 w-3 stroke-[1.5]" />
          </button>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              title="Hide Terminal"
              aria-label="Hide Terminal"
              className="inline-flex h-6 w-6 items-center justify-center border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3 w-3 stroke-[1.5]" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Stdin bar */}
      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 font-mono text-xs">
        <span className="shrink-0 text-[10px] uppercase text-[var(--ink-muted)]">
          stdin &gt;
        </span>
        <input
          type="text"
          value={stdinText}
          onChange={(e) => onStdinChange(e.target.value)}
          placeholder="Optional input for cin / scanf / input()..."
          aria-label="Terminal standard input"
          className="w-full bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
        />
      </div>

      {/* Output stream */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
        {!output && !running ? (
          <p className="text-[var(--ink-muted)]">
            Click Run on any C, C++, Python, or JS snippet to inspect compiler &amp; program output here.
          </p>
        ) : null}
        {output?.error ? (
          <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
            {output.error}
          </pre>
        ) : null}
        {output?.compileError ? (
          <pre className="whitespace-pre-wrap text-[var(--accent-terracotta)]">
            {output.compileError}
          </pre>
        ) : null}
        {output?.stdout ? (
          <pre className="whitespace-pre-wrap text-[var(--ink-primary)]">
            {output.stdout}
          </pre>
        ) : null}
        {output?.stderr ? (
          <pre className="mt-1 whitespace-pre-wrap text-[var(--accent-terracotta)]">
            {output.stderr}
          </pre>
        ) : null}
        {output &&
        !output.error &&
        !output.compileError &&
        !output.stdout &&
        !output.stderr ? (
          <span className="text-[var(--ink-muted)]">(process exited with no output)</span>
        ) : null}
      </div>
    </div>
  );
}
