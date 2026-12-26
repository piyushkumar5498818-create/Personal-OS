'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Lightbulb,
  ListChecks,
  Mic,
  Pencil,
  Trash2,
} from 'lucide-react';
import { CaptureBar } from '@/components/capture/capture-bar';
import { ConfirmCapture } from '@/components/capture/confirm-capture';
import { Listening } from '@/components/capture/listening';
import {
  formatRelativeTime,
  itemTypeToCaptureMode,
  parseVoiceCapture,
  type CaptureMode,
} from '@/lib/speech/parse-voice-capture';
import { useDictation } from '@/lib/speech/use-dictation';
import { usePttGesture } from '@/lib/speech/use-ptt-gesture';
import type { Item } from '@/lib/types/item';

type CapturePhase = 'idle' | 'listening' | 'confirming';

interface CaptureHomeProps {
  items: Item[];
  nowMs: number;
  onSaveCapture: (input: {
    text: string;
    type: CaptureMode;
    dueAt: string | null;
  }) => void;
  onUpdateItem: (id: string, patch: Partial<Pick<Item, 'title'>>) => void;
  onDeleteItem: (item: Item) => void;
  onOpenMacWindow?: () => void;
  defaultMode?: CaptureMode;
  voiceLanguage?: string;
  silenceAutoSaveMs?: number;
  confirmBeforeSave?: boolean;
  desktopPttKey?: 'control' | 'alt' | 'f9' | 'off';
}

function TypeIcon({ mode }: { mode: CaptureMode }) {
  const cls = 'h-4 w-4 shrink-0 stroke-[1.75]';
  if (mode === 'task') {
    return <CheckSquare className={`${cls} text-[var(--accent)]`} />;
  }
  if (mode === 'shopping') {
    return <ListChecks className={`${cls} text-[var(--warning)]`} />;
  }
  return <Lightbulb className={`${cls} text-[var(--text-muted)]`} />;
}

export function CaptureHome({
  items,
  nowMs,
  onSaveCapture,
  onUpdateItem,
  onDeleteItem,
  onOpenMacWindow,
  defaultMode = 'quick',
  voiceLanguage = 'en-US',
  silenceAutoSaveMs = 2000,
  confirmBeforeSave = true,
  desktopPttKey = 'control',
}: CaptureHomeProps) {
  const [phase, setPhase] = useState<CapturePhase>('idle');
  const [typedText, setTypedText] = useState('');
  const [modeOverride, setModeOverride] = useState<{
    base: CaptureMode;
    value: CaptureMode;
  } | null>(null);
  const selectedMode =
    modeOverride?.base === defaultMode ? modeOverride.value : defaultMode;
  const setSelectedMode = useCallback(
    (next: CaptureMode) => {
      setModeOverride({ base: defaultMode, value: next });
    },
    [defaultMode]
  );

  // Voice transcript accumulated during the current listening session
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [confirmType, setConfirmType] = useState<CaptureMode>('quick');
  const [confirmDueAt, setConfirmDueAt] = useState<string | null>(null);
  const [confirmDueLabel, setConfirmDueLabel] = useState<string | null>(null);

  // Inline Inbox row edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');

  const silenceTimerRef = useRef<number | null>(null);
  const voiceTranscriptRef = useRef('');
  const interimRef = useRef('');

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const transitionToConfirm = useCallback(
    (rawSpoken: string) => {
      clearSilenceTimer();
      const trimmed = rawSpoken.trim();
      if (!trimmed) {
        setPhase('idle');
        return;
      }
      const parsed = parseVoiceCapture(trimmed);
      if (!confirmBeforeSave) {
        onSaveCapture({
          text: parsed.cleanText,
          type: parsed.type,
          dueAt: parsed.dueAt,
        });
        setPhase('idle');
        return;
      }
      setConfirmText(parsed.cleanText);
      setConfirmType(parsed.type);
      setConfirmDueAt(parsed.dueAt);
      setConfirmDueLabel(parsed.dueLabel);
      setPhase('confirming');
    },
    [clearSilenceTimer, confirmBeforeSave, onSaveCapture]
  );

  const dictation = useDictation({
    lang: voiceLanguage,
    onFinalText: (chunk) => {
      const next = voiceTranscriptRef.current
        ? `${voiceTranscriptRef.current.trimEnd()} ${chunk}`
        : chunk;
      voiceTranscriptRef.current = next;
      setVoiceTranscript(next);

      clearSilenceTimer();
      if (silenceAutoSaveMs > 0) {
        silenceTimerRef.current = window.setTimeout(() => {
          dictation.stop();
          transitionToConfirm(
            [voiceTranscriptRef.current, interimRef.current]
              .filter(Boolean)
              .join(' ')
          );
        }, silenceAutoSaveMs);
      }
    },
  });

  useEffect(() => {
    interimRef.current = dictation.interimText;
  }, [dictation.interimText]);

  useEffect(() => {
    return () => clearSilenceTimer();
  }, [clearSilenceTimer]);

  const startVoiceSession = useCallback(() => {
    clearSilenceTimer();
    voiceTranscriptRef.current = '';
    setVoiceTranscript('');
    setPhase('listening');
    dictation.start();
  }, [clearSilenceTimer, dictation]);

  const stopVoiceSession = useCallback(() => {
    clearSilenceTimer();
    dictation.stop();
    const combined = [voiceTranscriptRef.current, interimRef.current]
      .filter(Boolean)
      .join(' ');
    transitionToConfirm(combined);
  }, [clearSilenceTimer, dictation, transitionToConfirm]);

  // Listen for Android Volume-Down >= 0.3s or Desktop Ctrl/F9 PTT events
  usePttGesture({
    onStart: startVoiceSession,
    onStop: stopVoiceSession,
    enabled: true,
    pttKey: desktopPttKey,
  });

  function handleTypedSubmit() {
    const trimmed = typedText.trim();
    if (!trimmed) return;
    const parsed = parseVoiceCapture(trimmed, selectedMode);
    onSaveCapture({
      text: parsed.cleanText,
      type: parsed.type,
      dueAt: parsed.dueAt,
    });
    setTypedText('');
  }

  function handleConfirmSave() {
    const trimmed = confirmText.trim();
    if (!trimmed) return;
    onSaveCapture({
      text: trimmed,
      type: confirmType,
      dueAt: confirmDueAt,
    });
    setConfirmText('');
    setVoiceTranscript('');
    voiceTranscriptRef.current = '';
    setPhase('idle');
  }

  const inboxItems = useMemo(() => {
    return [...items]
      .filter((it) => !it.deleted_at)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
  }, [items]);

  const listeningStatus: 'listening' | 'paused' | 'unavailable' =
    dictation.error && !dictation.listening
      ? 'unavailable'
      : dictation.listening
        ? 'listening'
        : 'paused';

  return (
    <div className="h-full overflow-y-auto bg-[var(--bg-canvas)] px-5 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-xl space-y-6 lg:grid lg:max-w-6xl lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-8 lg:space-y-0">
        {/* Left Column on Desktop: Voice/Type Hero Stage */}
        <div className="space-y-6">
          <div className="space-y-6 lg:rounded-[10px] lg:border lg:border-[var(--border)] lg:bg-[var(--bg-surface)]/40 lg:p-8">
            {/* State 1 / 2 / 3 */}
            {phase === 'listening' ? (
              <Listening
                transcript={voiceTranscript}
                interimText={dictation.interimText}
                status={listeningStatus}
                errorMessage={dictation.error}
                onStop={stopVoiceSession}
              />
            ) : phase === 'confirming' ? (
              <ConfirmCapture
                text={confirmText}
                onChangeText={setConfirmText}
                detectedType={confirmType}
                onChangeType={setConfirmType}
                dueLabel={confirmDueLabel}
                onSave={handleConfirmSave}
                onCancel={() => {
                  setConfirmText('');
                  setPhase('idle');
                }}
              />
            ) : (
              <div className="flex flex-col items-center gap-2.5 py-2 lg:py-6">
                <button
                  type="button"
                  onClick={startVoiceSession}
                  aria-label="Tap to speak"
                  className="flex h-24 w-24 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)] transition-opacity hover:opacity-90 lg:h-28 lg:w-28"
                >
                  <Mic className="h-9 w-9 stroke-[1.75] lg:h-10 lg:w-10" />
                </button>
                <span className="font-serif text-[18px] font-medium text-[var(--text)] lg:text-[20px]">
                  Tap to speak
                </span>
                <span className="hidden font-mono text-[12px] text-[var(--text-muted)] lg:inline">
                  or hold Control anywhere
                </span>
              </div>
            )}

            {/* Shared CaptureBar */}
            <CaptureBar
              value={typedText}
              onChange={setTypedText}
              mode={selectedMode}
              onChangeMode={setSelectedMode}
              onSubmit={handleTypedSubmit}
              dimmed={phase === 'listening'}
            />

            {onOpenMacWindow ? (
              <div className="hidden justify-end pt-1 lg:flex">
                <button
                  type="button"
                  onClick={onOpenMacWindow}
                  className="min-h-[32px] rounded-[6px] border border-[var(--border)] bg-[var(--bg-raised)] px-3 font-mono text-[11px] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
                >
                  Open Floating Window
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Column on Desktop: Inbox List (newest first) */}
        <section aria-label="Inbox" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Inbox
            </h2>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {inboxItems.length}
            </span>
          </div>

          {inboxItems.length === 0 ? (
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-5 text-center">
              <p className="text-[16px] text-[var(--text-muted)]">
                Nothing captured yet. Tap the mic or type above.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)] rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]">
              {inboxItems.map((item) => {
                const mode = itemTypeToCaptureMode(item.type);
                const isEditing = editingId === item.id;
                return (
                  <li
                    key={item.id}
                    className="group flex min-h-[52px] items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <TypeIcon mode={mode} />
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingValue}
                          onChange={(e) => setEditingValue(e.target.value)}
                          onBlur={() => {
                            if (editingValue.trim()) {
                              onUpdateItem(item.id, {
                                title: editingValue.trim(),
                              });
                            }
                            setEditingId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (editingValue.trim()) {
                                onUpdateItem(item.id, {
                                  title: editingValue.trim(),
                                });
                              }
                              setEditingId(null);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="w-full rounded-[6px] border border-[var(--accent)] bg-[var(--bg-canvas)] px-2 py-1 text-[16px] text-[var(--text)] focus:outline-none"
                        />
                      ) : (
                        <span className="truncate text-[16px] leading-[24px] text-[var(--text)]">
                          {item.title}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {formatRelativeTime(item.created_at, nowMs)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditingValue(item.title);
                        }}
                        aria-label={`Edit ${item.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] opacity-100 hover:bg-[var(--bg-raised)] hover:text-[var(--text)] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item)}
                        aria-label={`Delete ${item.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] opacity-100 hover:bg-[var(--bg-raised)] hover:text-[var(--danger)] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
