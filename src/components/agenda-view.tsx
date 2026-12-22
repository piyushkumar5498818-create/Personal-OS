'use client';

import { memo, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GripVertical,
  Inbox,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { ItemRow } from '@/components/item-row';
import { startGoogleCalendarOAuth } from '@/lib/gcal/oauth';
import {
  formatAgendaDayLabel,
  formatClockTime,
  formatTimestamp,
  getLocalDayBounds,
} from '@/lib/items/constants';
import type { CalendarEvent, Item } from '@/lib/types/item';

interface AgendaViewProps {
  items: Item[];
  nowMs?: number;
  calendarEvents: CalendarEvent[];
  gcalConnected: boolean;
  gcalLoading: boolean;
  isSignedIn: boolean;
  searchQuery: string;
  compact?: boolean;
  onRefreshCalendar: () => void;
  onOpenAuth: () => void;
  onCreateDeadline?: (input: {
    title: string;
    folderId: string | null;
    dueAt: string | null;
    syncToGcal: boolean;
  }) => void;
  onToggleComplete: (item: Item) => void;
  onUpdate: (
    id: string,
    patch: Partial<
      Pick<
        Item,
        | 'type'
        | 'title'
        | 'body'
        | 'folder_id'
        | 'attachments'
        | 'due_at'
        | 'sync_to_gcal'
      >
    >
  ) => void;
  onDelete: (item: Item) => void;
}

type TimelineEntry =
  | {
      kind: 'event';
      sortMs: number;
      key: string;
      event: CalendarEvent;
    }
  | {
      kind: 'item';
      sortMs: number;
      key: string;
      item: Item;
    };

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoFromDateAndTime(dayKey: string, timeStr: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const [hh, mm] = (timeStr || '18:00').split(':').map(Number);
  const local = new Date(y, (m || 1) - 1, d || 1, hh || 18, mm || 0, 0, 0);
  return local.toISOString();
}

function extractTimeHHMM(iso: string | null): string {
  if (!iso) return '18:00';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '18:00';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function eventOverlapsDay(
  event: CalendarEvent,
  dayStartMs: number,
  dayEndMs: number,
  dayKey: string
): boolean {
  if (event.is_all_day) {
    return event.start_at <= dayKey && dayKey < event.end_at;
  }
  const startMs = Date.parse(event.start_at);
  const endMs = Date.parse(event.end_at);
  if (Number.isNaN(startMs)) return false;
  const effectiveEnd = Number.isNaN(endMs) ? startMs : endMs;
  return startMs <= dayEndMs && effectiveEnd >= dayStartMs;
}

const DURATION_STORAGE_KEY = 'knowted:deadline-durations-v1';
const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 44;

function loadDurations(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DURATION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function saveDurations(map: Record<string, number>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DURATION_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function formatDurationLabel(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export const AgendaView = memo(function AgendaView({
  items,
  nowMs,
  calendarEvents,
  gcalConnected,
  gcalLoading,
  isSignedIn,
  searchQuery,
  compact = false,
  onRefreshCalendar,
  onOpenAuth,
  onCreateDeadline,
  onToggleComplete,
  onUpdate,
  onDelete,
}: AgendaViewProps) {
  const [connecting, setConnecting] = useState(false);
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'timeline'>(
    compact ? 'timeline' : 'month'
  );
  const [focusDate, setFocusDate] = useState(() => new Date());
  const [durations, setDurations] = useState<Record<string, number>>(() =>
    loadDurations()
  );

  // Add Deadline composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDate, setDraftDate] = useState(() => toLocalDateKey(new Date()));
  const [draftTime, setDraftTime] = useState('18:00');
  const [draftDuration, setDraftDuration] = useState(60);
  const [draftSyncGcal, setDraftSyncGcal] = useState(false);

  // Drag & Drop state
  const [dragItemId, setDragItemId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  useEffect(() => {
    if (compact) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'SELECT' ||
          t.isContentEditable)
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'm') {
        e.preventDefault();
        setViewMode('month');
      } else if (k === 'w') {
        e.preventDefault();
        setViewMode('week');
      } else if (k === 'd') {
        e.preventDefault();
        setFocusDate(new Date());
        setViewMode('day');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compact]);

  const q = searchQuery.trim().toLowerCase();
  const todayKey = toLocalDateKey(new Date());

  const {
    todayEntries,
    upcomingEntries,
    todayLabel,
    todayCounts,
    scheduledByDay,
    unscheduledTasks,
    eventsByDay,
  } = useMemo(() => {
    const now = new Date();
    const { startMs, endMs, dayKey } = getLocalDayBounds(now);
    const linkedEventIds = new Set(
      items
        .map((item) => item.gcal_event_id)
        .filter((id): id is string => Boolean(id))
    );

    const matchesSearch = (title: string, body: string) => {
      if (!q) return true;
      return title.toLowerCase().includes(q) || body.toLowerCase().includes(q);
    };

    const todayList: TimelineEntry[] = [];
    const upcomingList: TimelineEntry[] = [];
    const dayDeadlinesMap = new Map<string, Item[]>();
    const unscheduled: Item[] = [];
    const dayEventsMap = new Map<string, CalendarEvent[]>();

    let eventCount = 0;
    let taskCount = 0;
    let quickCount = 0;

    for (const event of calendarEvents) {
      if (linkedEventIds.has(event.id)) continue;
      if (!matchesSearch(event.title, event.description)) continue;

      const evDayKey = event.is_all_day
        ? event.start_at.slice(0, 10)
        : toLocalDateKey(new Date(event.start_at));
      const existingEvs = dayEventsMap.get(evDayKey) ?? [];
      existingEvs.push(event);
      dayEventsMap.set(evDayKey, existingEvs);

      if (eventOverlapsDay(event, startMs, endMs, dayKey)) {
        eventCount += 1;
        todayList.push({
          kind: 'event',
          sortMs: event.is_all_day ? startMs : Date.parse(event.start_at),
          key: `event-${event.id}`,
          event,
        });
      } else {
        const eventStartMs = event.is_all_day
          ? Date.parse(`${event.start_at}T00:00:00`)
          : Date.parse(event.start_at);
        if (!Number.isNaN(eventStartMs) && eventStartMs > endMs) {
          upcomingList.push({
            kind: 'event',
            sortMs: eventStartMs,
            key: `upcoming-event-${event.id}`,
            event,
          });
        }
      }
    }

    for (const item of items) {
      if (!matchesSearch(item.title, item.body)) continue;

      if (item.type === 'task' || item.type === 'shopping') {
        if (item.due_at) {
          const dueMs = Date.parse(item.due_at);
          if (Number.isNaN(dueMs)) continue;
          const dKey = toLocalDateKey(new Date(dueMs));
          const list = dayDeadlinesMap.get(dKey) ?? [];
          list.push(item);
          dayDeadlinesMap.set(dKey, list);

          if (dueMs >= startMs && dueMs <= endMs) {
            taskCount += 1;
            todayList.push({
              kind: 'item',
              sortMs: dueMs,
              key: `item-${item.id}`,
              item,
            });
          } else if (dueMs > endMs) {
            upcomingList.push({
              kind: 'item',
              sortMs: dueMs,
              key: `upcoming-item-${item.id}`,
              item,
            });
          }
        } else if (!item.is_completed) {
          unscheduled.push(item);
        }
      } else if (item.type === 'quick') {
        const itemMs = Date.parse(item.created_at);
        if (!Number.isNaN(itemMs) && itemMs >= startMs && itemMs <= endMs) {
          quickCount += 1;
          todayList.push({
            kind: 'item',
            sortMs: itemMs,
            key: `item-${item.id}`,
            item,
          });
        }
      }
    }

    todayList.sort((a, b) => a.sortMs - b.sortMs);
    upcomingList.sort((a, b) => a.sortMs - b.sortMs);

    return {
      todayEntries: todayList,
      upcomingEntries: upcomingList.slice(0, 14),
      todayLabel: formatAgendaDayLabel(now),
      todayCounts: {
        events: eventCount,
        tasks: taskCount,
        quick: quickCount,
      },
      scheduledByDay: dayDeadlinesMap,
      unscheduledTasks: unscheduled,
      eventsByDay: dayEventsMap,
    };
  }, [calendarEvents, items, q]);

  const calendarGridDays = useMemo(() => {
    const year = focusDate.getFullYear();
    const month = focusDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = firstOfMonth.getDay(); // 0=Sun
    const gridStart = new Date(year, month, 1 - startOffset);

    const cells: Array<{
      date: Date;
      dayKey: string;
      inMonth: boolean;
    }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      cells.push({
        date: d,
        dayKey: toLocalDateKey(d),
        inMonth: d.getMonth() === month,
      });
    }
    return cells;
  }, [focusDate]);

  const timeGridDays = useMemo(() => {
    if (viewMode === 'day') {
      return [{ date: focusDate, dayKey: toLocalDateKey(focusDate) }];
    }
    const startOfWeek = new Date(
      focusDate.getFullYear(),
      focusDate.getMonth(),
      focusDate.getDate() - focusDate.getDay()
    );
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(
        startOfWeek.getFullYear(),
        startOfWeek.getMonth(),
        startOfWeek.getDate() + i
      );
      return { date: d, dayKey: toLocalDateKey(d) };
    });
  }, [focusDate, viewMode]);

  const groupedUpcoming = useMemo(() => {
    const groups = new Map<string, TimelineEntry[]>();
    for (const entry of upcomingEntries) {
      const label =
        entry.kind === 'event'
          ? formatAgendaDayLabel(new Date(entry.event.start_at))
          : formatAgendaDayLabel(new Date(entry.item.due_at ?? entry.item.created_at));
      const list = groups.get(label) ?? [];
      list.push(entry);
      groups.set(label, list);
    }
    return Array.from(groups.entries());
  }, [upcomingEntries]);

  function openAddDeadlineForDay(dayKey: string, timeStr = '18:00') {
    setDraftDate(dayKey);
    setDraftTime(timeStr);
    setDraftDuration(60);
    setDraftTitle('');
    setDraftSyncGcal(gcalConnected);
    setComposerOpen(true);
  }

  function handleSaveDeadline(e: React.FormEvent) {
    e.preventDefault();
    const title = draftTitle.trim();
    if (!title || !onCreateDeadline) return;
    const dueAt = draftDate ? isoFromDateAndTime(draftDate, draftTime) : null;
    onCreateDeadline({
      title,
      folderId: null,
      dueAt,
      syncToGcal: Boolean(draftSyncGcal && dueAt),
    });
    setDraftTitle('');
    setComposerOpen(false);
  }

  function handleDropOnDay(dayKey: string, overrideTime?: string) {
    if (!dragItemId) return;
    const target = items.find((i) => i.id === dragItemId);
    setDragItemId(null);
    setDropTarget(null);
    if (!target) return;
    const timeStr = overrideTime ?? extractTimeHHMM(target.due_at);
    const nextDue = isoFromDateAndTime(dayKey, timeStr);
    onUpdate(target.id, { due_at: nextDue });
  }

  function startResizeDuration(
    e: React.PointerEvent<HTMLDivElement>,
    itemId: string,
    initialMins: number
  ) {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    let latestMins = initialMins;

    function onMove(ev: PointerEvent) {
      const deltaPx = ev.clientY - startY;
      const deltaQuarterHours = Math.round((deltaPx / HOUR_HEIGHT) * 4);
      latestMins = Math.min(480, Math.max(15, initialMins + deltaQuarterHours * 15));
      setDurations((prev) => ({ ...prev, [itemId]: latestMins }));
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDurations((prev) => {
        const next = { ...prev, [itemId]: latestMins };
        saveDurations(next);
        return next;
      });
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function handleDropUnschedule() {
    if (!dragItemId) return;
    const target = items.find((i) => i.id === dragItemId);
    setDragItemId(null);
    setDropTarget(null);
    if (!target || !target.due_at) return;
    onUpdate(target.id, { due_at: null });
  }

  function handleDropDelete() {
    if (!dragItemId) return;
    const target = items.find((i) => i.id === dragItemId);
    setDragItemId(null);
    setDropTarget(null);
    if (!target) return;
    onDelete(target);
  }

  function handleConnectGcal() {
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    setConnecting(true);
    void startGoogleCalendarOAuth().catch(() => {
      setConnecting(false);
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex items-center gap-3">
          <Calendar className="h-4 w-4 stroke-[1.5] text-[var(--accent-sage)]" />
          <div>
            <h1 className="font-serif text-lg font-medium text-[var(--ink-primary)]">
              Deadlines
            </h1>
            <p className="font-mono text-[11px] text-[var(--ink-muted)]">
              {todayLabel} · {todayCounts.tasks} due today ·{' '}
              {unscheduledTasks.length} unscheduled
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact ? (
            <div className="flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 font-mono text-[11px]">
              {(
                [
                  { id: 'month', label: 'Month', key: 'M' },
                  { id: 'week', label: 'Week', key: 'W' },
                  { id: 'day', label: 'Day', key: 'D' },
                  { id: 'timeline', label: 'List', key: '' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    if (v.id === 'day') setFocusDate(new Date());
                    setViewMode(v.id);
                  }}
                  title={v.key ? `Shortcut: ${v.key}` : undefined}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors ${
                    viewMode === v.id
                      ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span>{v.label}</span>
                  {v.key ? (
                    <span className="opacity-70 text-[9px]">{v.key}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}

          {onCreateDeadline ? (
            <button
              type="button"
              onClick={() => openAddDeadlineForDay(todayKey)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-sage)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>Add Deadline</span>
            </button>
          ) : null}

          {gcalConnected ? (
            <button
              type="button"
              onClick={onRefreshCalendar}
              disabled={gcalLoading}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-sage)] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 stroke-[1.5] ${gcalLoading ? 'animate-spin' : ''}`}
              />
              <span>Sync GCal</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectGcal}
              disabled={connecting}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-peach)]"
            >
              <CalendarPlus className="h-3 w-3 stroke-[1.5] text-[var(--accent-peach)]" />
              <span>{connecting ? 'Connecting…' : 'Google Calendar'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Add Deadline Composer */}
      {composerOpen && onCreateDeadline ? (
        <form
          onSubmit={handleSaveDeadline}
          className="pos-flow-in flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--accent-sage)]/60 bg-[var(--bg-surface)] p-3"
        >
          <input
            type="text"
            autoFocus
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Deadline title (e.g. Submit Lab Report)..."
            className="h-8 min-w-[200px] flex-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
          />
          <input
            type="date"
            value={draftDate}
            onChange={(e) => setDraftDate(e.target.value)}
            className="h-8 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
          />
          <input
            type="time"
            value={draftTime}
            onChange={(e) => setDraftTime(e.target.value)}
            className="h-8 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
          />
          <select
            value={draftDuration}
            onChange={(e) => setDraftDuration(Number(e.target.value))}
            aria-label="Deadline duration"
            className="h-8 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
          >
            <option value={30}>30m</option>
            <option value={60}>1h</option>
            <option value={90}>1.5h</option>
            <option value={120}>2h</option>
            <option value={180}>3h</option>
          </select>
          {gcalConnected ? (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 font-mono text-[11px] text-[var(--ink-primary)]">
              <input
                type="checkbox"
                checked={draftSyncGcal}
                onChange={(e) => setDraftSyncGcal(e.target.checked)}
                className="accent-[var(--accent-sage)]"
              />
              <span>GCal</span>
            </label>
          ) : null}
          <button
            type="submit"
            disabled={!draftTitle.trim()}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--accent-sage)] px-3.5 font-mono text-[11px] font-medium text-[var(--on-accent)] disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => setComposerOpen(false)}
            aria-label="Cancel deadline"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </form>
      ) : null}

      {/* Drag-Out Dropzones (Unschedule or Delete) visible while dragging */}
      {dragItemId ? (
        <div className="pos-flow-in grid grid-cols-2 gap-2">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDropTarget('unschedule');
            }}
            onDragLeave={() => setDropTarget(null)}
            onDrop={(e) => {
              e.preventDefault();
              handleDropUnschedule();
            }}
            className={`flex items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-2.5 font-mono text-xs transition-colors ${
              dropTarget === 'unschedule'
                ? 'border-[var(--accent-peach)] bg-[var(--accent-peach)]/15 text-[var(--accent-peach)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)]'
            }`}
          >
            <Inbox className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Drop here to unschedule</span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDropTarget('delete');
            }}
            onDragLeave={() => setDropTarget(null)}
            onDrop={(e) => {
              e.preventDefault();
              handleDropDelete();
            }}
            className={`flex items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-2.5 font-mono text-xs transition-colors ${
              dropTarget === 'delete'
                ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)]/15 text-[var(--accent-terracotta)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)]'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Drop here to remove</span>
          </div>
        </div>
      ) : null}

      {viewMode !== 'timeline' && !compact ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
          {/* Notion / GCal-style Month, Week & Day Calendar */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setFocusDate((prev) =>
                      viewMode === 'month'
                        ? new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                        : viewMode === 'week'
                          ? new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 7)
                          : new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 1)
                    )
                  }
                  aria-label="Previous period"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
                <button
                  type="button"
                  onClick={() => setFocusDate(new Date())}
                  className="rounded-full border border-[var(--border-hairline)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFocusDate((prev) =>
                      viewMode === 'month'
                        ? new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                        : viewMode === 'week'
                          ? new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 7)
                          : new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1)
                    )
                  }
                  aria-label="Next period"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <ChevronRight className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
                <span className="ml-2 font-serif text-sm font-medium text-[var(--ink-primary)]">
                  {viewMode === 'day'
                    ? focusDate.toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : focusDate.toLocaleDateString(undefined, {
                        month: 'long',
                        year: 'numeric',
                      })}
                </span>
              </div>
              <span className="hidden font-mono text-[10px] text-[var(--ink-muted)] sm:inline">
                {viewMode === 'month'
                  ? 'Drag deadlines between days · Click any day to add'
                  : 'Click any time slot to add · Drag bottom edge to resize'}
              </span>
            </div>

            {viewMode === 'month' ? (
              <>
                <div className="grid shrink-0 grid-cols-7 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="px-2 py-1.5 text-center">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6 overflow-y-auto">
              {calendarGridDays.map((cell) => {
                const dayItems = scheduledByDay.get(cell.dayKey) ?? [];
                const dayEvents = eventsByDay.get(cell.dayKey) ?? [];
                const isToday = cell.dayKey === todayKey;
                const isDropHere = dropTarget === cell.dayKey;

                return (
                  <div
                    key={cell.dayKey}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dropTarget !== cell.dayKey) setDropTarget(cell.dayKey);
                    }}
                    onDragLeave={() => {
                      if (dropTarget === cell.dayKey) setDropTarget(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnDay(cell.dayKey);
                    }}
                    onClick={() => openAddDeadlineForDay(cell.dayKey)}
                    className={`group flex min-h-[86px] cursor-pointer flex-col border-b border-r border-[var(--border-hairline)] p-1.5 transition-colors ${
                      isDropHere
                        ? 'bg-[var(--accent-sage)]/15'
                        : cell.inMonth
                          ? 'bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface)]/40'
                          : 'bg-[var(--bg-surface)]/25 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 font-mono text-[10px] ${
                          isToday
                            ? 'bg-[var(--accent-sage)] font-semibold text-[var(--on-accent)]'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>
                      <Plus className="h-3 w-3 text-[var(--ink-muted)] opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>

                    <div className="mt-1 space-y-1 overflow-y-auto">
                      {dayItems.map((item) => (
                        <div
                          key={item.id}
                          draggable
                          onClick={(e) => e.stopPropagation()}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDragItemId(item.id);
                          }}
                          onDragEnd={() => {
                            setDragItemId(null);
                            setDropTarget(null);
                          }}
                          className={`flex cursor-grab items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] active:cursor-grabbing ${
                            item.is_completed
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 text-[var(--ink-muted)] line-through'
                              : 'border-[var(--accent-peach)]/50 bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleComplete(item)}
                            aria-label="Toggle deadline completion"
                            className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
                              item.is_completed
                                ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)]'
                                : 'border-[var(--accent-peach)]'
                            }`}
                          />
                          <span className="min-w-0 flex-1 truncate">
                            {item.title}
                          </span>
                        </div>
                      ))}

                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          onClick={(e) => e.stopPropagation()}
                          className="truncate rounded-md border border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/10 px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent-sage)]"
                          title={ev.title}
                        >
                          {ev.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
              </>
            ) : (
              /* GCal-style Week & Day Hourly Time-Grid with proportional resize */
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div
                  style={{
                    gridTemplateColumns: `52px repeat(${timeGridDays.length}, minmax(0, 1fr))`,
                  }}
                  className="grid shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]"
                >
                  <div className="px-2 py-2 text-right">Time</div>
                  {timeGridDays.map((d) => {
                    const isToday = d.dayKey === todayKey;
                    return (
                      <div
                        key={d.dayKey}
                        className={`border-l border-[var(--border-hairline)] px-2 py-2 text-center ${
                          isToday ? 'text-[var(--accent-sage)] font-semibold' : ''
                        }`}
                      >
                        {d.date.toLocaleDateString(undefined, {
                          weekday: 'short',
                          day: 'numeric',
                        })}
                      </div>
                    );
                  })}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto">
                  <div
                    style={{
                      gridTemplateColumns: `52px repeat(${timeGridDays.length}, minmax(0, 1fr))`,
                      height: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px`,
                    }}
                    className="grid relative"
                  >
                    {/* Hour labels */}
                    <div className="relative select-none border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/25 font-mono text-[10px] text-[var(--ink-muted)]">
                      {Array.from(
                        { length: END_HOUR - START_HOUR },
                        (_, idx) => START_HOUR + idx
                      ).map((hr) => (
                        <div
                          key={hr}
                          style={{ height: `${HOUR_HEIGHT}px` }}
                          className="border-b border-[var(--border-hairline)]/60 pr-1.5 pt-0.5 text-right"
                        >
                          {String(hr).padStart(2, '0')}:00
                        </div>
                      ))}
                    </div>

                    {/* Day columns */}
                    {timeGridDays.map((d) => {
                      const dayItems = scheduledByDay.get(d.dayKey) ?? [];
                      return (
                        <div
                          key={d.dayKey}
                          className="relative border-l border-[var(--border-hairline)]"
                        >
                          {Array.from(
                            { length: END_HOUR - START_HOUR },
                            (_, idx) => START_HOUR + idx
                          ).map((hr) => {
                            const slotKey = `${d.dayKey}-${hr}`;
                            const timeStr = `${String(hr).padStart(2, '0')}:00`;
                            return (
                              <div
                                key={slotKey}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  if (dropTarget !== slotKey) setDropTarget(slotKey);
                                }}
                                onDragLeave={() => {
                                  if (dropTarget === slotKey) setDropTarget(null);
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  handleDropOnDay(d.dayKey, timeStr);
                                }}
                                onClick={() => openAddDeadlineForDay(d.dayKey, timeStr)}
                                style={{ height: `${HOUR_HEIGHT}px` }}
                                className={`cursor-pointer border-b border-[var(--border-hairline)]/50 transition-colors ${
                                  dropTarget === slotKey
                                    ? 'bg-[var(--accent-sage)]/20'
                                    : 'hover:bg-[var(--bg-surface)]/40'
                                }`}
                              />
                            );
                          })}

                          {/* Proportionally sized & bottom-resizable deadline blocks */}
                          {dayItems.map((item) => {
                            const dueDate = item.due_at ? new Date(item.due_at) : null;
                            const hour = dueDate ? dueDate.getHours() : 18;
                            const min = dueDate ? dueDate.getMinutes() : 0;
                            const clampedHour = Math.min(
                              END_HOUR - 1,
                              Math.max(START_HOUR, hour)
                            );
                            const mins = durations[item.id] ?? 60;
                            const topPx =
                              (clampedHour - START_HOUR + min / 60) * HOUR_HEIGHT;
                            const heightPx = Math.max(
                              22,
                              Math.round((mins / 60) * HOUR_HEIGHT)
                            );

                            return (
                              <div
                                key={item.id}
                                draggable
                                onClick={(e) => e.stopPropagation()}
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  setDragItemId(item.id);
                                }}
                                onDragEnd={() => {
                                  setDragItemId(null);
                                  setDropTarget(null);
                                }}
                                style={{
                                  top: `${topPx}px`,
                                  height: `${heightPx}px`,
                                }}
                                className={`absolute inset-x-1 z-10 flex cursor-grab flex-col justify-between overflow-hidden rounded-lg border px-2 py-1 font-mono text-[10px] active:cursor-grabbing ${
                                  item.is_completed
                                    ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 text-[var(--ink-muted)] line-through'
                                    : 'border-[var(--accent-peach)] bg-[var(--bg-surface)]/95 text-[var(--ink-primary)]'
                                }`}
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => onToggleComplete(item)}
                                    aria-label="Toggle deadline completion"
                                    className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
                                      item.is_completed
                                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)]'
                                        : 'border-[var(--accent-peach)]'
                                    }`}
                                  />
                                  <span className="min-w-0 flex-1 truncate font-medium">
                                    {item.title}
                                  </span>
                                  <span className="shrink-0 text-[9px] text-[var(--accent-peach)]">
                                    {formatDurationLabel(mins)}
                                  </span>
                                </div>

                                {/* Bottom resize handle */}
                                <div
                                  onPointerDown={(e) =>
                                    startResizeDuration(e, item.id, mins)
                                  }
                                  title="Drag to resize duration"
                                  className="h-1.5 w-full cursor-ns-resize rounded-b bg-[var(--accent-peach)]/30 hover:bg-[var(--accent-peach)]/70"
                                />
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Unscheduled / Drag-In Backlog Drawer */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDropTarget('unschedule-tray');
            }}
            onDragLeave={() => setDropTarget(null)}
            onDrop={(e) => {
              e.preventDefault();
              handleDropUnschedule();
            }}
            className={`flex w-full shrink-0 flex-col rounded-2xl border bg-[var(--bg-surface)]/40 p-3 lg:w-64 ${
              dropTarget === 'unschedule-tray'
                ? 'border-[var(--accent-peach)] bg-[var(--accent-peach)]/10'
                : 'border-[var(--border-hairline)]'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Unscheduled ({unscheduledTasks.length})
              </span>
              <span className="font-mono text-[10px] text-[var(--accent-peach)]">
                Drag onto calendar
              </span>
            </div>

            <div className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {unscheduledTasks.length === 0 ? (
                <p className="py-6 text-center font-mono text-[11px] text-[var(--ink-muted)]">
                  No unscheduled deadlines. Drag a calendar item here to unschedule it.
                </p>
              ) : (
                unscheduledTasks.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragItemId(item.id)}
                    onDragEnd={() => {
                      setDragItemId(null);
                      setDropTarget(null);
                    }}
                    className="flex cursor-grab items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--ink-primary)] active:cursor-grabbing"
                  >
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                    <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Timeline View (Compact Rail or Timeline toggle) */
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto">
          <section>
            <h2 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              Today · {todayLabel}
            </h2>

            {todayEntries.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-4 font-mono text-xs text-[var(--ink-muted)]">
                No deadlines or events scheduled for today.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                {todayEntries.map((entry) => {
                  if (entry.kind === 'event') {
                    const ev = entry.event;
                    return (
                      <div
                        key={entry.key}
                        className="flex items-start justify-between gap-2 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-[var(--accent-sage)]/15 px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent-sage)]">
                              GCal
                            </span>
                            <span className="truncate text-sm font-medium text-[var(--ink-primary)]">
                              {ev.title}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--ink-muted)]">
                            <span>
                              {ev.is_all_day
                                ? 'All day'
                                : `${formatClockTime(ev.start_at)} – ${formatClockTime(ev.end_at)}`}
                            </span>
                            {ev.location ? (
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3 stroke-[1.5]" />
                                {ev.location}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        {ev.html_link ? (
                          <a
                            href={ev.html_link}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open event in Google Calendar"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-transparent text-[var(--ink-muted)] hover:border-[var(--border-hairline)] hover:text-[var(--ink-primary)]"
                          >
                            <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
                          </a>
                        ) : null}
                      </div>
                    );
                  }

                  return (
                    <ItemRow
                      key={entry.key}
                      item={entry.item}
                      nowMs={nowMs}
                      onToggleComplete={onToggleComplete}
                      onUpdate={onUpdate}
                      onDelete={onDelete}
                    />
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              Upcoming Deadlines
            </h2>

            {groupedUpcoming.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-4 font-mono text-xs text-[var(--ink-muted)]">
                Nothing upcoming yet.
              </div>
            ) : (
              <div className="space-y-3">
                {groupedUpcoming.map(([dayLabel, entries]) => (
                  <div key={dayLabel}>
                    <p className="mb-1 font-mono text-[11px] text-[var(--ink-muted)]">
                      {dayLabel}
                    </p>
                    <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                      {entries.map((entry) => {
                        if (entry.kind === 'event') {
                          const ev = entry.event;
                          return (
                            <div
                              key={entry.key}
                              className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                            >
                              <span className="truncate text-[var(--ink-primary)]">
                                {ev.title}
                              </span>
                              <span className="shrink-0 font-mono text-[11px] text-[var(--ink-muted)]">
                                {ev.is_all_day
                                  ? 'All day'
                                  : formatClockTime(ev.start_at)}
                              </span>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={entry.key}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                          >
                            <span className="truncate text-[var(--ink-primary)]">
                              {entry.item.title}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-[var(--accent-peach)]">
                              {entry.item.due_at
                                ? formatTimestamp(entry.item.due_at)
                                : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
});
