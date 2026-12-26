'use client';

import type { RefObject } from 'react';
import { CornerDownLeft } from 'lucide-react';
import {
  MODE_LABEL,
  type CaptureMode,
} from '@/lib/speech/parse-voice-capture';

interface CaptureBarProps {
  value: string;
  onChange: (next: string) => void;
  mode: CaptureMode;
  onChangeMode: (next: CaptureMode) => void;
  onSubmit: () => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  showSaveWithReturn?: boolean;
  dimmed?: boolean;
}

const MODES: CaptureMode[] = ['quick', 'task', 'shopping'];

export function CaptureBar({
  value,
  onChange,
  mode,
  onChangeMode,
  onSubmit,
  inputRef,
  showSaveWithReturn = false,
  dimmed = false,
}: CaptureBarProps) {
  return (
    <div className={`space-y-3 transition-opacity ${dimmed ? 'opacity-50' : ''}`}>
      <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2.5 focus-within:border-[var(--accent)]">
        <label htmlFor="capture-or-type" className="sr-only">
          Or type
        </label>
        <input
          id="capture-or-type"
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onSubmit();
            }
          }}
          placeholder="Or type"
          className="min-h-[28px] w-full bg-transparent text-[16px] leading-[24px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Capture type"
          className="flex items-center gap-2"
        >
          {MODES.map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeMode(m)}
                className={`min-h-[36px] rounded-[6px] border px-3 font-mono text-[13px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {MODE_LABEL[m]}
              </button>
            );
          })}
        </div>

        {showSaveWithReturn ? (
          <button
            type="button"
            onClick={onSubmit}
            disabled={!value.trim()}
            className="inline-flex min-h-[36px] items-center gap-2 rounded-[6px] bg-[var(--accent-strong)] px-3.5 text-[15px] font-semibold text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-45"
          >
            <span>Save</span>
            <span className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--on-accent)]/25 px-1.5 py-0.5 font-mono text-[11px] font-medium">
              <CornerDownLeft className="h-3 w-3" />
              <span>Return</span>
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
