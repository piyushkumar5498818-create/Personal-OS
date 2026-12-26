'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Lightbulb,
  ListChecks,
  Mic,
  MicOff,
  Square,
  X,
} from 'lucide-react';
import { CaptureBar } from '@/components/capture/capture-bar';
import { ConfirmCapture } from '@/components/capture/confirm-capture';
import {
  formatRelativeTime,
  itemTypeToCaptureMode,
  parseVoiceCapture,
  type CaptureMode,
} from '@/lib/speech/parse-voice-capture';
import { useDictation } from '@/lib/speech/use-dictation';
import type { Item } from '@/lib/types/item';

interface MacCaptureWindowProps {
  items: Item[];
  nowMs: number;
  onSaveCapture: (input: {
    text: string;
    type: CaptureMode;
    dueAt: string | null;
  }) => void;
  onClose: () => void;
  defaultMode?: CaptureMode;
  voiceLanguage?: string;
}

function TypeIcon({ mode }: { mode: CaptureMode }) {
  const cls = 'h-3.5 w-3.5 shrink-0 stroke-[1.75]';
  if (mode === 'task') return <CheckSquare className={`${cls} text-[var(--accent)]`} />;
  if (mode === 'shopping') return <ListChecks className={`${cls} text-[var(--warning)]`} />;
  return <Lightbulb className={`${cls} text-[var(--text-muted)]`} />;
}

export function MacCaptureWindow({
  items,
  nowMs,
  onSaveCapture,
  onClose,
  defaultMode = 'quick',
  voiceLanguage = 'en-US',
}: MacCaptureWindowProps) {
  const [typedText, setTypedText] = useState('');
  const [mode, setMode] = useState<CaptureMode>(defaultMode);
  const [voiceText, setVoiceText] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [confirmType, setConfirmType] = useState<CaptureMode>('quick');
  const [confirmDueAt, setConfirmDueAt] = useState<string | null>(null);
  const [confirmDueLabel, setConfirmDueLabel] = useState<string | null>(null);

  const voiceRef = useRef('');

  const dictation = useDictation({
    lang: voiceLanguage,
    onFinalText: (chunk) => {
      const next = voiceRef.current
        ? `${voiceRef.current.trimEnd()} ${chunk}`
        : chunk;
      voiceRef.current = next;
      setVoiceText(next);
    },
  });

  // Opens already listening on mount
  useEffect(() => {
    dictation.start();

    function handlePttStop() {
      dictation.stop();
      const spoken = voiceRef.current.trim();
      if (spoken) {
        const parsed = parseVoiceCapture(spoken);
        setConfirmText(parsed.cleanText);
        setConfirmType(parsed.type);
        setConfirmDueAt(parsed.dueAt);
        setConfirmDueLabel(parsed.dueLabel);
        setConfirming(true);
      }
    }

    window.addEventListener('knowted:ptt-stop', handlePttStop);
    return () => {
      window.removeEventListener('knowted:ptt-stop', handlePttStop);
      dictation.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recentThree = useMemo(() => {
    return [...items]
      .filter((it) => !it.deleted_at)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      .slice(0, 3);
  }, [items]);

  const liveDisplay = [voiceText.trim(), dictation.interimText.trim()]
    .filter(Boolean)
    .join(' ');

  function handleStopToConfirm() {
    dictation.stop();
    const spoken = liveDisplay.trim();
    if (!spoken) return;
    const parsed = parseVoiceCapture(spoken);
    setConfirmText(parsed.cleanText);
    setConfirmType(parsed.type);
    setConfirmDueAt(parsed.dueAt);
    setConfirmDueLabel(parsed.dueLabel);
    setConfirming(true);
  }

  function handleSaveBar() {
    const raw = (typedText || liveDisplay).trim();
    if (!raw) return;
    const parsed = parseVoiceCapture(raw, mode);
    onSaveCapture({
      text: parsed.cleanText,
      type: parsed.type,
      dueAt: parsed.dueAt,
    });
    setTypedText('');
    setVoiceText('');
    voiceRef.current = '';
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Floating voice capture"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] rounded-[10px] border border-[var(--border)] bg-[var(--bg-canvas)] p-4"
      >
        {confirming ? (
          <ConfirmCapture
            text={confirmText}
            onChangeText={setConfirmText}
            detectedType={confirmType}
            onChangeType={setConfirmType}
            dueLabel={confirmDueLabel}
            autoSaveHint={false}
            onSave={() => {
              if (!confirmText.trim()) return;
              onSaveCapture({
                text: confirmText.trim(),
                type: confirmType,
                dueAt: confirmDueAt,
              });
              onClose();
            }}
            onCancel={() => {
              setConfirming(false);
              onClose();
            }}
          />
        ) : (
          <div className="space-y-4">
            {/* Top Listening Row */}
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={
                  dictation.listening
                    ? handleStopToConfirm
                    : () => dictation.start()
                }
                aria-label={dictation.listening ? 'Stop listening' : 'Start listening'}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 bg-[var(--bg-surface)] transition-colors ${
                  dictation.error && !dictation.listening
                    ? 'border-[var(--danger)] text-[var(--danger)]'
                    : dictation.listening
                      ? 'border-[var(--warning)] text-[var(--warning)]'
                      : 'border-[var(--accent)] text-[var(--accent)]'
                }`}
              >
                {dictation.error && !dictation.listening ? (
                  <MicOff className="h-5 w-5" />
                ) : dictation.listening ? (
                  <Square className="h-4 w-4 fill-current" />
                ) : (
                  <Mic className="h-5 w-5" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <p className="min-h-[24px] text-[16px] leading-[24px] text-[var(--text)]">
                  {dictation.error && !dictation.listening ? (
                    <span className="text-[var(--danger)]">
                      Speech unavailable, type instead
                    </span>
                  ) : liveDisplay ? (
                    liveDisplay
                  ) : (
                    <span className="text-[var(--text-muted)]">
                      Speak now…
                    </span>
                  )}
                </p>
                <p className="mt-1 font-mono text-[11px] font-medium text-[var(--warning)]">
                  {dictation.error && !dictation.listening
                    ? 'Paused'
                    : dictation.listening
                      ? 'Listening · Control to stop'
                      : 'Paused'}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close capture window"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Or type + 3 Mode Chips + Save Return */}
            <CaptureBar
              value={typedText}
              onChange={setTypedText}
              mode={mode}
              onChangeMode={setMode}
              onSubmit={handleSaveBar}
              showSaveWithReturn
            />

            {/* 3 Most Recent Inbox Items */}
            <div className="border-t border-[var(--border)] pt-3">
              <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Inbox
              </p>
              {recentThree.length === 0 ? (
                <p className="text-[14px] text-[var(--text-muted)]">
                  No recent captures.
                </p>
              ) : (
                <ul className="space-y-2">
                  {recentThree.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-[14px]"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-[var(--text)]">
                        <TypeIcon mode={itemTypeToCaptureMode(item.type)} />
                        <span className="truncate">{item.title}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                        {formatRelativeTime(item.created_at, nowMs)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
