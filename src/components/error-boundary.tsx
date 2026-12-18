'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Check, Copy, RotateCcw } from 'lucide-react';
import { formatErrorReport, reportError } from '@/lib/errors/error-bus';

interface ErrorBoundaryProps {
  paneName: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
  copied: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    error: null,
    copied: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error, copied: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportError(
      `${this.props.paneName}${info.componentStack ? ' (Render)' : ''}`,
      error
    );
  }

  private handleReset = () => {
    this.setState({ error: null, copied: false });
  };

  private handleCopy = () => {
    const err = this.state.error;
    if (!err || typeof navigator === 'undefined' || !navigator.clipboard) return;
    const text = formatErrorReport({
      id: 'boundary',
      source: this.props.paneName,
      message: err.message || 'Render error',
      stack: err.stack,
      timestamp: new Date().toISOString(),
    });
    void navigator.clipboard.writeText(text).then(() => {
      this.setState({ copied: true });
      window.setTimeout(() => {
        this.setState({ copied: false });
      }, 1500);
    });
  };

  render() {
    const { error, copied } = this.state;
    if (!error) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="flex h-full min-h-[220px] w-full items-center justify-center p-6"
      >
        <div className="w-full max-w-md border border-[var(--accent-terracotta)]/70 bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 text-[var(--accent-terracotta)]">
            <AlertTriangle className="h-4 w-4 shrink-0 stroke-[1.5]" />
            <h2 className="font-serif text-base font-medium text-[var(--ink-primary)]">
              {this.props.paneName} encountered an error
            </h2>
          </div>

          <p className="mt-2 font-mono text-xs leading-relaxed text-[var(--accent-terracotta)]">
            {error.message || 'Unexpected render failure.'}
          </p>

          {error.stack ? (
            <pre className="mt-3 max-h-28 overflow-auto border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[10px] leading-relaxed whitespace-pre text-[var(--ink-muted)]">
              {error.stack}
            </pre>
          ) : null}

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex h-8 items-center gap-1.5 border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Retry Pane</span>
            </button>
            <button
              type="button"
              onClick={this.handleCopy}
              className="inline-flex h-8 items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 stroke-[1.5] text-[var(--accent-sage)]" />
              ) : (
                <Copy className="h-3.5 w-3.5 stroke-[1.5]" />
              )}
              <span>{copied ? 'Copied' : 'Copy Details'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
