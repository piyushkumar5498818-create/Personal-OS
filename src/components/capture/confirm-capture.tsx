'use client';

import { useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import {
  MODE_LABEL,
  type CaptureMode,
} from '@/lib/speech/parse-voice-capture';

interface ConfirmCaptureProps {
  text: string;
  onChangeText: (next: string) => void;
  detectedType: CaptureMode;
  onChangeType: (next: CaptureMode) => void;
  dueLabel: string | null;
  onSave: () => void;
  onCancel: () => void;
  autoSaveHint?: boolean;
}

const MODES: CaptureMode[] = ['quick', 'task', 'shopping'];

export function ConfirmCapture({
  text,
  onChangeText,
  detectedType,
  onChangeType,
  dueLabel,
  onSave,
  onCancel,
  autoSaveHint = true,
}: ConfirmCaptureProps) {
  const [changingType, setChangingType] = useState(false);

  const badgeText = dueLabel
    ? `${MODE_LABEL[detectedType]} · ${dueLabel}`
    : MODE_LABEL[detectedType];

  return (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-[var(--accent)] bg-[var(--bg-surface)] p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-[6px] border border-[var(--accent)]/40 bg-[var(--accent-strong)]/25 px-2.5 py-1 font-mono text-[13px] font-medium text-[var(--text)]">
            {badgeText}
          </span>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Confirming
          </span>
        </div>

        <label htmlFor="confirm-capture-text" className="sr-only">
          Edit captured text
        </label>
        <textarea
          id="confirm-capture-text"
          rows={2}
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          className="w-full resize-none rounded-[10px] border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2.5 text-[16px] leading-[24px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        />

        {changingType ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onChangeType(m);
                  setChangingType(false);
                }}
                className={`min-h-[36px] rounded-[6px] border px-3 font-mono text-[13px] font-medium ${
                  detectedType === m
                    ? 'border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-raised)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {MODE_LABEL[m]}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setChangingType((prev) => !prev)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg-raised)] px-3 text-[15px] font-semibold text-[var(--text)] hover:border-[var(--accent)]"
          >
            <Pencil className="h-4 w-4 stroke-[1.5]" />
            <span>Change</span>
          </button>

          <button
            type="button"
            onClick={onSave}
            disabled={!text.trim()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-[var(--accent-strong)] px-3 text-[15px] font-semibold text-[var(--on-accent)] hover:opacity-90 disabled:opacity-45"
          >
            <Check className="h-4 w-4 stroke-[2]" />
            <span>Save</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="mt-2 w-full py-1.5 text-center font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          Discard
        </button>
      </div>

      {autoSaveHint ? (
        <p className="text-center text-[13px] text-[var(--text-muted)]">
          Saves automatically after 2 seconds of silence
        </p>
      ) : null}
    </div>
  );
}
