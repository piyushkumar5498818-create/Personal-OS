'use client';

import { MicOff, Square } from 'lucide-react';

interface ListeningProps {
  transcript: string;
  interimText: string;
  status: 'listening' | 'paused' | 'unavailable';
  errorMessage?: string | null;
  onStop: () => void;
}

export function Listening({
  transcript,
  interimText,
  status,
  errorMessage,
  onStop,
}: ListeningProps) {
  const combined = [transcript.trim(), interimText.trim()]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex flex-col items-center space-y-6">
      {/* Live Transcript Card */}
      <div
        aria-live="polite"
        className={`w-full rounded-[10px] border bg-[var(--bg-surface)] p-4 ${
          status === 'unavailable'
            ? 'border-[var(--danger)]'
            : 'border-[var(--warning)]'
        }`}
      >
        <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-wider">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              status === 'unavailable'
                ? 'bg-[var(--danger)]'
                : 'bg-[var(--warning)]'
            }`}
          />
          <span
            className={
              status === 'unavailable'
                ? 'text-[var(--danger)]'
                : 'text-[var(--warning)]'
            }
          >
            {status === 'unavailable'
              ? 'Speech unavailable, type instead'
              : status === 'paused'
                ? 'Paused'
                : 'Listening…'}
          </span>
        </div>

        <p className="min-h-[56px] text-[18px] leading-[28px] text-[var(--text)]">
          {status === 'unavailable' ? (
            <span className="text-[16px] text-[var(--danger)]">
              {errorMessage || 'Speech unavailable, type instead.'}
            </span>
          ) : combined ? (
            <>
              <span>{combined}</span>
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-5 w-0.5 align-middle bg-[var(--warning)]"
              />
            </>
          ) : (
            <span className="text-[16px] text-[var(--text-muted)]">
              Speak your thought, task, or checklist…
            </span>
          )}
        </p>
      </div>

      {/* 96px Hero Stop Button with Gold Outline */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop listening"
          className={`flex h-24 w-24 items-center justify-center rounded-full border-2 bg-[var(--bg-surface)] transition-colors ${
            status === 'unavailable'
              ? 'border-[var(--danger)] text-[var(--danger)]'
              : 'border-[var(--warning)] text-[var(--warning)] hover:bg-[var(--bg-raised)]'
          }`}
        >
          {status === 'unavailable' ? (
            <MicOff className="h-8 w-8 stroke-[1.75]" />
          ) : (
            <Square className="h-7 w-7 fill-current stroke-[1.5]" />
          )}
        </button>

        <span className="text-[16px] font-medium text-[var(--text)]">
          Stop
        </span>
        <span
          className={`font-mono text-[13px] font-medium ${
            status === 'unavailable'
              ? 'text-[var(--danger)]'
              : 'text-[var(--warning)]'
          }`}
        >
          {status === 'unavailable'
            ? 'Speech unavailable, type instead'
            : status === 'paused'
              ? 'Paused'
              : 'Listening…'}
        </span>
        <p className="text-center text-[13px] text-[var(--text-muted)]">
          Saves automatically after 2 seconds of silence
        </p>
      </div>
    </div>
  );
}
