'use client';

import { useMemo, type RefObject } from 'react';
import {
  Calendar,
  CheckSquare,
  CornerDownLeft,
  FileText,
  ListChecks,
  X,
  Zap,
} from 'lucide-react';
import { parseCaptureInput } from '@/lib/db/indexeddb';
import { ITEM_TYPE_LIST, ITEM_TYPE_META } from '@/lib/items/constants';
import type { ItemType } from '@/lib/types/item';

interface QuickCaptureBarProps {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  mode: ItemType;
  dueAt: string;
  syncToGcal: boolean;
  onValueChange: (next: string) => void;
  onModeChange: (next: ItemType) => void;
  onDueAtChange: (next: string) => void;
  onSyncToGcalChange: (next: boolean) => void;
  onSubmit: () => void;
  compact?: boolean;
}

function TypeIcon({ type }: { type: ItemType }) {
  const iconClass = 'h-3.5 w-3.5 stroke-[1.5]';
  switch (type) {
    case 'quick':
      return <Zap className={iconClass} />;
    case 'task':
      return <ListChecks className={iconClass} />;
    case 'shopping':
      return <CheckSquare className={iconClass} />;
    case 'note':
      return <FileText className={iconClass} />;
  }
}

export function QuickCaptureBar({
  inputRef,
  value,
  mode,
  dueAt,
  syncToGcal,
  onValueChange,
  onModeChange,
  onDueAtChange,
  onSyncToGcalChange,
  onSubmit,
  compact = false,
}: QuickCaptureBarProps) {
  const detectedType = useMemo(() => {
    if (!value.trim()) return mode;
    return parseCaptureInput(value, mode).type;
  }, [value, mode]);

  const activeMeta = ITEM_TYPE_META[mode];
  const hasPrefixOverride = value.trim().length > 0 && detectedType !== mode;
  const showTaskScheduleBar = detectedType === 'task';

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (value.trim()) {
        onSubmit();
      }
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) {
          onSubmit();
        }
      }}
      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-2.5 py-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {ITEM_TYPE_LIST.map((entry) => {
            const isActive = mode === entry.type;
            return (
              <button
                key={entry.type}
                type="button"
                onClick={() => {
                  onModeChange(entry.type);
                  inputRef.current?.focus();
                }}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
                  isActive
                    ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <TypeIcon type={entry.type} />
                <span>{entry.shortLabel}</span>
                {entry.shortcut && !compact ? (
                  <kbd
                    className={`hidden font-mono text-[10px] md:inline ${
                      isActive
                        ? 'text-[var(--on-accent)] opacity-85'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {entry.shortcut}
                  </kbd>
                ) : null}
              </button>
            );
          })}
        </div>

        {hasPrefixOverride ? (
          <span className="shrink-0 border border-[var(--accent-peach)]/50 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--accent-peach)]">
            -&gt; {ITEM_TYPE_META[detectedType].shortLabel}
          </span>
        ) : (
          <span className="hidden shrink-0 font-mono text-[11px] text-[var(--ink-muted)] sm:inline">
            Enter to save
          </span>
        )}
      </div>

      <div className="flex items-end gap-2 p-2.5">
        <textarea
          ref={inputRef}
          rows={compact ? 1 : 2}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={activeMeta.placeholder}
          aria-label="Quick capture input"
          className="min-h-[40px] w-full resize-none bg-transparent text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          aria-label="Save item"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-4 text-xs font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] md:min-h-[36px]"
        >
          <span>Add</span>
          <CornerDownLeft className="h-3.5 w-3.5 stroke-[1.5]" />
        </button>
      </div>

      {showTaskScheduleBar ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-2.5 py-1.5">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="capture-due-at"
              className="font-mono text-[11px] text-[var(--ink-muted)]"
            >
              Due
            </label>
            <input
              id="capture-due-at"
              type="datetime-local"
              value={dueAt}
              onChange={(e) => {
                const next = e.target.value;
                onDueAtChange(next);
                if (!next && syncToGcal) {
                  onSyncToGcalChange(false);
                }
              }}
              className="h-7 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-[11px] text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
            {dueAt ? (
              <button
                type="button"
                onClick={() => {
                  onDueAtChange('');
                  onSyncToGcalChange(false);
                }}
                aria-label="Clear due date"
                className="inline-flex h-7 w-7 items-center justify-center border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3 w-3 stroke-[1.5]" />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            disabled={!dueAt}
            onClick={() => onSyncToGcalChange(!syncToGcal)}
            aria-pressed={syncToGcal}
            className={`inline-flex h-7 items-center gap-1.5 border px-2 font-mono text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)] ${
              syncToGcal
                ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--on-accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Sync to Calendar</span>
          </button>
        </div>
      ) : null}
    </form>
  );
}
