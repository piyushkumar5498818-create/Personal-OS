'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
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
  Mic,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { ItemRow } from '@/components/item-row';
import { Tabs } from '@/components/ui';
import { startGoogleCalendarOAuth } from '@/lib/gcal/oauth';
import { useDictation } from '@/lib/speech/use-dictation';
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
  }) => string | void;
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

type EdgeCursor = 'grab' | 'ns-resize' | 'ew-resize';

interface ActiveGesture {
  mode:
    | 'move'
    | 'resize-top'
    | 'resize-bottom'
    | 'resize-left'
    | 'resize-right'
    | 'create-drag';
  itemId?: string;
  originDayIdx: number;
  originStartMins: number;
  originDurationMins: number;
  dayIdx: number;
  startMins: number;
  durationMins: number;
  moved: boolean;
}

const DURATION_STORAGE_KEY = 'knowted:deadline-durations-v1';
const START_HOUR = 0;
const END_HOUR = 24;
const HOUR_HEIGHT = 48;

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

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoFromDateAndMins(dayKey: string, totalMins: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const clamped = Math.max(0, Math.min(23 * 60 + 45, totalMins));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return new Date(y, (m || 1) - 1, d || 1, hh, mm, 0, 0).toISOString();
}

function isoFromDateAndTime(dayKey: string, timeStr: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).toISOString();
}

function extractTimeHHMM(iso: string | null): string {
  if (!iso) return '09:00';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '09:00';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function minsToHHMM(mins: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, mins));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function hhmmToMins(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatTimeRange(startMins: number, durationMins: number): string {
  return `${minsToHHMM(startMins)} – ${minsToHHMM(startMins + durationMins)}`;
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

interface PositionedBlock<T> {
  data: T;
  startMins: number;
  durationMins: number;
  col: number;
  totalCols: number;
}

function computeOverlapLayout<T>(
  entries: Array<{ data: T; startMins: number; durationMins: number }>
): Array<PositionedBlock<T>> {
  const sorted = [...entries].sort((a, b) => a.startMins - b.startMins);
  const results: Array<PositionedBlock<T>> = [];
  const active: Array<{ endMins: number; col: number; groupIdx: number }> = [];
  const groupMaxCol: number[] = [];

  for (const entry of sorted) {
    const endMins = entry.startMins + Math.max(15, entry.durationMins);
    for (let i = active.length - 1; i >= 0; i--) {
      if (active[i].endMins <= entry.startMins) {
        active.splice(i, 1);
      }
    }
    const usedCols = new Set(active.map((a) => a.col));
    let col = 0;
    while (usedCols.has(col)) col++;

    const groupIdx =
      active.length > 0 ? active[0].groupIdx : groupMaxCol.length;
    if (groupIdx === groupMaxCol.length) {
      groupMaxCol.push(col + 1);
    } else {
      groupMaxCol[groupIdx] = Math.max(groupMaxCol[groupIdx], col + 1);
    }

    active.push({ endMins, col, groupIdx });
    results.push({
      data: entry.data,
      startMins: entry.startMins,
      durationMins: Math.max(15, entry.durationMins),
      col,
      totalCols: groupIdx, // temporarily store groupIdx, resolve below
    });
  }

  return results.map((r) => ({
    ...r,
    totalCols: Math.max(1, groupMaxCol[r.totalCols] ?? 1),
  }));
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
  const [agendaTab, setAgendaTab] = useState<'today' | 'upcoming'>('today');
  const [overdueOpen, setOverdueOpen] = useState(false);
  const [showAllToday, setShowAllToday] = useState(false);
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'timeline'>(
    compact ? 'timeline' : 'week'
  );
  const [focusDate, setFocusDate] = useState(() => new Date());
  const [durations, setDurations] = useState<Record<string, number>>(() =>
    loadDurations()
  );

  // Add / Edit Deadline Modal Composer
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDate, setDraftDate] = useState(() => toLocalDateKey(new Date()));
  const [draftStartTime, setDraftStartTime] = useState('09:00');
  const [draftEndTime, setDraftEndTime] = useState('10:00');
  const [draftSyncGcal, setDraftSyncGcal] = useState(false);

  // HTML5 Drag & Drop for Month + Unscheduled tray
  const [dragItemId, setDragItemId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  // 2D GCal Pointer Gesture state for Week/Day grid
  const [gesture, setGesture] = useState<ActiveGesture | null>(null);
  const [hoverCursors, setHoverCursors] = useState<Record<string, EdgeCursor>>(
    {}
  );
  const timeGridBodyRef = useRef<HTMLDivElement | null>(null);

  const q = searchQuery.trim().toLowerCase();
  const todayKey = toLocalDateKey(new Date());

  // Scroll Week/Day grid to ~08:00 on mount/view switch
  useEffect(() => {
    if ((viewMode === 'week' || viewMode === 'day') && timeGridBodyRef.current) {
      timeGridBodyRef.current.scrollTop = 7 * HOUR_HEIGHT;
    }
  }, [viewMode]);

  // M / W / D keyboard shortcuts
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
    const startOffset = firstOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      return {
        date: d,
        dayKey: toLocalDateKey(d),
        inMonth: d.getMonth() === month,
      };
    });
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
          : formatAgendaDayLabel(
              new Date(entry.item.due_at ?? entry.item.created_at)
            );
      const list = groups.get(label) ?? [];
      list.push(entry);
      groups.set(label, list);
    }
    return Array.from(groups.entries());
  }, [upcomingEntries]);

  function openAddDeadline(
    dayKey: string,
    startTime = '09:00',
    endTime = '10:00'
  ) {
    setEditingItemId(null);
    setDraftDate(dayKey);
    setDraftStartTime(startTime);
    setDraftEndTime(endTime);
    setDraftTitle('');
    setDraftSyncGcal(gcalConnected);
    setComposerOpen(true);
  }

  function openEditDeadline(item: Item) {
    setEditingItemId(item.id);
    setDraftTitle(item.title);
    const dKey = item.due_at
      ? toLocalDateKey(new Date(item.due_at))
      : todayKey;
    const sTime = extractTimeHHMM(item.due_at);
    const startM = hhmmToMins(sTime);
    const dur = durations[item.id] ?? 60;
    setDraftDate(dKey);
    setDraftStartTime(sTime);
    setDraftEndTime(minsToHHMM(Math.min(23 * 60 + 59, startM + dur)));
    setDraftSyncGcal(item.sync_to_gcal);
    setComposerOpen(true);
  }

  const taskDictation = useDictation({
    onFinalText: (spoken) =>
      setDraftTitle((prev) =>
        prev.trim() ? `${prev.trimEnd()} ${spoken}` : spoken
      ),
  });

  function handleSaveDeadline(e: React.FormEvent) {
    e.preventDefault();
    taskDictation.stop();
    const title = draftTitle.trim();
    if (!title) return;
    const startM = hhmmToMins(draftStartTime);
    const endM = hhmmToMins(draftEndTime);
    const durationMins = Math.max(15, endM > startM ? endM - startM : 60);
    const dueAt = draftDate
      ? isoFromDateAndTime(draftDate, draftStartTime)
      : null;

    if (editingItemId) {
      onUpdate(editingItemId, {
        title,
        due_at: dueAt,
        sync_to_gcal: Boolean(draftSyncGcal && dueAt),
      });
      setDurations((prev) => {
        const next = { ...prev, [editingItemId]: durationMins };
        saveDurations(next);
        return next;
      });
    } else if (onCreateDeadline) {
      const createdId = onCreateDeadline({
        title,
        folderId: null,
        dueAt,
        syncToGcal: Boolean(draftSyncGcal && dueAt),
      });
      if (typeof createdId === 'string' && createdId) {
        setDurations((prev) => {
          const next = { ...prev, [createdId]: durationMins };
          saveDurations(next);
          return next;
        });
      }
    }

    setDraftTitle('');
    setEditingItemId(null);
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

  function detectEdgeCursor(
    e: React.PointerEvent<HTMLDivElement>
  ): EdgeCursor {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (y <= 6 || rect.height - y <= 6) return 'ns-resize';
    if (viewMode === 'week' && (x <= 6 || rect.width - x <= 6)) {
      return 'ew-resize';
    }
    return 'grab';
  }

  function startEventGesture(
    e: React.PointerEvent<HTMLDivElement>,
    item: Item,
    dayIdx: number,
    startMins: number,
    durationMins: number
  ) {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const colWidth = rect.width;

    let mode: ActiveGesture['mode'] = 'move';
    if (y <= 6) mode = 'resize-top';
    else if (rect.height - y <= 6) mode = 'resize-bottom';
    else if (viewMode === 'week' && x <= 6) mode = 'resize-left';
    else if (viewMode === 'week' && rect.width - x <= 6) mode = 'resize-right';

    const startX = e.clientX;
    const startY = e.clientY;
    let latest: ActiveGesture = {
      mode,
      itemId: item.id,
      originDayIdx: dayIdx,
      originStartMins: startMins,
      originDurationMins: durationMins,
      dayIdx,
      startMins,
      durationMins,
      moved: false,
    };
    setGesture(latest);

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const moved = latest.moved || Math.hypot(dx, dy) > 4;
      const deltaQuarterHours = Math.round((dy / HOUR_HEIGHT) * 4);
      const deltaMins = deltaQuarterHours * 15;
      const dayStepWidth = Math.max(80, colWidth);
      const deltaDays =
        timeGridDays.length > 1 ? Math.round(dx / dayStepWidth) : 0;

      let nextDayIdx = latest.originDayIdx;
      let nextStart = latest.originStartMins;
      let nextDur = latest.originDurationMins;

      if (mode === 'move') {
        nextDayIdx = Math.max(
          0,
          Math.min(timeGridDays.length - 1, latest.originDayIdx + deltaDays)
        );
        nextStart = Math.max(
          0,
          Math.min(24 * 60 - nextDur, latest.originStartMins + deltaMins)
        );
      } else if (mode === 'resize-bottom') {
        nextDur = Math.max(
          15,
          Math.min(24 * 60 - nextStart, latest.originDurationMins + deltaMins)
        );
      } else if (mode === 'resize-top') {
        const endMins = latest.originStartMins + latest.originDurationMins;
        const candidateStart = Math.max(
          0,
          Math.min(endMins - 15, latest.originStartMins + deltaMins)
        );
        nextStart = candidateStart;
        nextDur = endMins - candidateStart;
      } else if (mode === 'resize-left' || mode === 'resize-right') {
        nextDayIdx = Math.max(
          0,
          Math.min(timeGridDays.length - 1, latest.originDayIdx + deltaDays)
        );
      }

      latest = {
        ...latest,
        dayIdx: nextDayIdx,
        startMins: nextStart,
        durationMins: nextDur,
        moved,
      };
      setGesture(latest);
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setGesture(null);

      if (!latest.moved) {
        openEditDeadline(item);
        return;
      }

      const targetDay = timeGridDays[latest.dayIdx]?.dayKey;
      if (targetDay) {
        const nextDue = isoFromDateAndMins(targetDay, latest.startMins);
        onUpdate(item.id, { due_at: nextDue });
      }
      if (latest.durationMins !== latest.originDurationMins) {
        setDurations((prev) => {
          const next = { ...prev, [item.id]: latest.durationMins };
          saveDurations(next);
          return next;
        });
      }
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function startCreateDrag(
    e: React.PointerEvent<HTMLDivElement>,
    dayIdx: number,
    dayKey: string
  ) {
    if (e.button !== 0) return;
    e.preventDefault();
    const colRect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - colRect.top;
    const rawMins = (relY / HOUR_HEIGHT) * 60;
    const startSnap = Math.max(
      0,
      Math.min(23 * 60 + 45, Math.floor(rawMins / 15) * 15)
    );
    const startY = e.clientY;

    let latest: ActiveGesture = {
      mode: 'create-drag',
      originDayIdx: dayIdx,
      originStartMins: startSnap,
      originDurationMins: 60,
      dayIdx,
      startMins: startSnap,
      durationMins: 60,
      moved: false,
    };
    setGesture(latest);

    function onMove(ev: PointerEvent) {
      const dy = ev.clientY - startY;
      const moved = latest.moved || Math.abs(dy) > 6;
      const curY = ev.clientY - colRect.top;
      const curSnap = Math.max(
        0,
        Math.min(24 * 60, Math.round(((curY / HOUR_HEIGHT) * 60) / 15) * 15)
      );
      const minStart = Math.min(startSnap, curSnap);
      const maxEnd = Math.max(startSnap + 15, curSnap);
      latest = {
        ...latest,
        startMins: minStart,
        durationMins: moved ? Math.max(15, maxEnd - minStart) : 60,
        moved,
      };
      setGesture(latest);
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setGesture(null);

      const sTime = minsToHHMM(latest.startMins);
      const eTime = minsToHHMM(
        Math.min(23 * 60 + 59, latest.startMins + latest.durationMins)
      );
      openAddDeadline(dayKey, sTime, eTime);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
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

  const nowDate = new Date(nowMs ?? Date.now());
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex items-center gap-3">
          <Calendar className="h-4 w-4 stroke-[1.5] text-[var(--accent-sage)]" />
          <div>
            <h1 className="font-serif text-lg font-medium text-[var(--ink-primary)]">
              {agendaTab === 'today' ? `Today · ${todayLabel}` : 'Upcoming'}
            </h1>
            <p className="font-mono text-[11px] text-[var(--ink-muted)]">
              {todayCounts.tasks} due today · {unscheduledTasks.length} unscheduled
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            aria-label="Today and Upcoming views"
            value={agendaTab}
            onChange={setAgendaTab}
            options={[
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
            ]}
          />

          {!compact && agendaTab === 'upcoming' ? (
            <div className="flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 font-mono text-[11px]">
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
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
                    viewMode === v.id
                      ? 'bg-[var(--accent-sage)] text-[var(--on-accent)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span>{v.label}</span>
                  {v.key ? (
                    <span className="text-[9px] opacity-70">{v.key}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}

          {onCreateDeadline ? (
            <button
              type="button"
              onClick={() => openAddDeadline(todayKey)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-sage)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90"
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
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-sage)] disabled:opacity-50"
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
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-peach)]"
            >
              <CalendarPlus className="h-3 w-3 stroke-[1.5] text-[var(--accent-peach)]" />
              <span>{connecting ? 'Connecting…' : 'Google Calendar'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Deadline Composer with Starting From & Till When */}
      {composerOpen ? (
        <form
          onSubmit={handleSaveDeadline}
          className="pos-flow-in flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--accent-sage)]/60 bg-[var(--bg-surface)] p-3"
        >
          <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
            <input
              type="text"
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Add title (e.g. DSA Practice, Lab Submission)..."
              className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
            <button
              type="button"
              onClick={taskDictation.toggle}
              aria-label={
                taskDictation.listening
                  ? 'Stop voice dictation'
                  : 'Start voice dictation'
              }
              aria-pressed={taskDictation.listening}
              title={
                taskDictation.listening ? 'Stop dictation' : 'Dictate task'
              }
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
                taskDictation.listening
                  ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta)]/15 text-[var(--accent-terracotta)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {taskDictation.listening ? (
                <Square className="h-3 w-3 fill-current" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          <input
            type="date"
            value={draftDate}
            onChange={(e) => setDraftDate(e.target.value)}
            aria-label="Date"
            className="h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
          />
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink-muted)]">
            <span>From</span>
            <input
              type="time"
              value={draftStartTime}
              onChange={(e) => setDraftStartTime(e.target.value)}
              aria-label="Starting from"
              className="h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
            <span>Till</span>
            <input
              type="time"
              value={draftEndTime}
              onChange={(e) => setDraftEndTime(e.target.value)}
              aria-label="Till when"
              className="h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-sage)] focus:outline-none"
            />
          </div>
          {gcalConnected ? (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 font-mono text-[11px] text-[var(--ink-primary)]">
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
            className="inline-flex h-8 items-center gap-1 rounded-md bg-[var(--accent-sage)] px-3.5 font-mono text-[11px] font-medium text-[var(--on-accent)] disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>{editingItemId ? 'Update' : 'Save'}</span>
          </button>
          {editingItemId ? (
            <button
              type="button"
              onClick={() => {
                const target = items.find((i) => i.id === editingItemId);
                if (target) onDelete(target);
                setComposerOpen(false);
                setEditingItemId(null);
              }}
              aria-label="Delete deadline"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--accent-terracotta)]/50 text-[var(--accent-terracotta)] hover:bg-[var(--accent-terracotta)]/15"
            >
              <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setComposerOpen(false);
              setEditingItemId(null);
            }}
            aria-label="Cancel deadline"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        </form>
      ) : null}

      {agendaTab === 'today' ? (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          {(() => {
            const { startMs, endMs } = getLocalDayBounds();
            const overdueItems = items
              .filter(
                (it) =>
                  (it.type === 'task' || it.type === 'shopping') &&
                  !it.is_completed &&
                  it.due_at &&
                  Date.parse(it.due_at) < startMs
              )
              .sort((a, b) => Date.parse(a.due_at!) - Date.parse(b.due_at!));

            const dueTodayItems = items
              .filter((it) => {
                if (it.type !== 'task' && it.type !== 'shopping') return false;
                if (it.is_completed) return false;
                if (!it.due_at) return false;
                const ms = Date.parse(it.due_at);
                return ms >= startMs && ms <= endMs;
              })
              .sort((a, b) => Date.parse(a.due_at!) - Date.parse(b.due_at!));

            const todayCalEvents = calendarEvents
              .filter((ev) => {
                if (ev.is_all_day) {
                  return ev.start_at <= todayKey && todayKey < ev.end_at;
                }
                const s = Date.parse(ev.start_at);
                const e = Date.parse(ev.end_at);
                return !Number.isNaN(s) && s <= endMs && (Number.isNaN(e) ? s : e) >= startMs;
              })
              .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));

            const visibleDueToday = showAllToday
              ? dueTodayItems
              : dueTodayItems.slice(0, 7);

            return (
              <>
                {overdueItems.length > 0 ? (
                  <section className="rounded-lg border border-[var(--accent-terracotta)]/40 bg-[var(--bg-surface)] p-3">
                    <button
                      type="button"
                      onClick={() => setOverdueOpen((prev) => !prev)}
                      className="flex w-full items-center justify-between text-left"
                    >
                      <span className="font-mono text-xs font-medium text-[var(--accent-terracotta)]">
                        Overdue ({overdueItems.length})
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                        {overdueOpen ? 'Hide' : 'Show'}
                      </span>
                    </button>
                    {overdueOpen ? (
                      <div className="mt-2 space-y-1.5">
                        {overdueItems.map((it) => (
                          <ItemRow
                            key={it.id}
                            item={it}
                            onToggleComplete={onToggleComplete}
                            onUpdate={onUpdate}
                            onDelete={onDelete}
                          />
                        ))}
                      </div>
                    ) : null}
                  </section>
                ) : null}

                <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                      Due today ({dueTodayItems.length})
                    </h2>
                    {dueTodayItems.length > 7 ? (
                      <button
                        type="button"
                        onClick={() => setShowAllToday((prev) => !prev)}
                        className="font-mono text-[11px] text-[var(--accent-sage)] hover:underline"
                      >
                        {showAllToday ? 'Show less' : `Show all (${dueTodayItems.length})`}
                      </button>
                    ) : null}
                  </div>
                  {visibleDueToday.length === 0 ? (
                    <p className="py-3 text-xs text-[var(--ink-muted)]">
                      Nothing due today. Press <kbd className="font-mono">N</kbd> to capture or add a deadline.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {visibleDueToday.map((it) => (
                        <ItemRow
                          key={it.id}
                          item={it}
                          onToggleComplete={onToggleComplete}
                          onUpdate={onUpdate}
                          onDelete={onDelete}
                        />
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                      Calendar ({todayCalEvents.length})
                    </h2>
                    {!gcalConnected ? (
                      <button
                        type="button"
                        onClick={handleConnectGcal}
                        disabled={connecting}
                        className="font-mono text-[11px] text-[var(--accent-sage)] hover:underline disabled:opacity-50"
                      >
                        {connecting ? 'Connecting...' : 'Connect Google Calendar'}
                      </button>
                    ) : null}
                  </div>
                  {todayCalEvents.length === 0 ? (
                    <p className="py-3 text-xs text-[var(--ink-muted)]">
                      No calendar events today.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {todayCalEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="shrink-0 font-mono text-[11px] text-[var(--accent-sage)]">
                              {ev.is_all_day ? 'All day' : formatClockTime(ev.start_at)}
                            </span>
                            <span className="truncate font-medium text-[var(--ink-primary)]">
                              {ev.title}
                            </span>
                          </div>
                          {ev.html_link ? (
                            <a
                              href={ev.html_link}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0 font-mono text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                            >
                              Open
                            </a>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            );
          })()}
        </div>
      ) : (
      <>
      {/* Drag-Out Dropzones (Unschedule or Delete) visible while HTML5 dragging */}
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
          {/* Google Calendar Clone: Month, Week & Day */}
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
                          ? new Date(
                              prev.getFullYear(),
                              prev.getMonth(),
                              prev.getDate() - 7
                            )
                          : new Date(
                              prev.getFullYear(),
                              prev.getMonth(),
                              prev.getDate() - 1
                            )
                    )
                  }
                  aria-label="Previous period"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
                <button
                  type="button"
                  onClick={() => setFocusDate(new Date())}
                  className="rounded-md border border-[var(--border-hairline)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent-sage)]"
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
                          ? new Date(
                              prev.getFullYear(),
                              prev.getMonth(),
                              prev.getDate() + 7
                            )
                          : new Date(
                              prev.getFullYear(),
                              prev.getMonth(),
                              prev.getDate() + 1
                            )
                    )
                  }
                  aria-label="Next period"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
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
                  : 'Drag on grid to create · Drag edges to resize · Drag center to move'}
              </span>
            </div>

            {viewMode === 'month' ? (
              <>
                <div className="grid shrink-0 grid-cols-7 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(
                    (d) => (
                      <div key={d} className="px-2 py-1.5 text-center">
                        {d}
                      </div>
                    )
                  )}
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
                          if (dropTarget !== cell.dayKey)
                            setDropTarget(cell.dayKey);
                        }}
                        onDragLeave={() => {
                          if (dropTarget === cell.dayKey) setDropTarget(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropOnDay(cell.dayKey);
                        }}
                        onClick={() => openAddDeadline(cell.dayKey)}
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
                            className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-md px-1 font-mono text-[10px] ${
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
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditDeadline(item);
                              }}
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
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleComplete(item);
                                }}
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
              /* 99% GCal Clone: Week & Day 24-Hour Grid with 2D Drag, All-Edge Resize & Overlap Layout */
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div
                  style={{
                    gridTemplateColumns: `56px repeat(${timeGridDays.length}, minmax(0, 1fr))`,
                  }}
                  className="grid shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]"
                >
                  <div className="px-2 py-2 text-right">GMT</div>
                  {timeGridDays.map((d) => {
                    const isToday = d.dayKey === todayKey;
                    const allDayEvents = (eventsByDay.get(d.dayKey) ?? []).filter(
                      (ev) => ev.is_all_day
                    );
                    return (
                      <div
                        key={d.dayKey}
                        className="border-l border-[var(--border-hairline)] px-2 py-1.5 text-center"
                      >
                        <div
                          className={
                            isToday
                              ? 'font-semibold text-[var(--accent-sage)]'
                              : ''
                          }
                        >
                          {d.date.toLocaleDateString(undefined, {
                            weekday: 'short',
                            day: 'numeric',
                          })}
                        </div>
                        {allDayEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className="mt-1 truncate rounded bg-[var(--accent-sage)]/15 px-1 py-0.5 text-[9px] text-[var(--accent-sage)]"
                          >
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>

                <div
                  ref={timeGridBodyRef}
                  className="min-h-0 flex-1 overflow-y-auto"
                >
                  <div
                    style={{
                      gridTemplateColumns: `56px repeat(${timeGridDays.length}, minmax(0, 1fr))`,
                      height: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px`,
                    }}
                    className="relative grid select-none"
                  >
                    {/* Hour Gutter */}
                    <div className="relative border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/25 font-mono text-[10px] text-[var(--ink-muted)]">
                      {Array.from(
                        { length: END_HOUR - START_HOUR },
                        (_, idx) => START_HOUR + idx
                      ).map((hr) => (
                        <div
                          key={hr}
                          style={{ height: `${HOUR_HEIGHT}px` }}
                          className="border-b border-[var(--border-hairline)]/60 pr-2 pt-0.5 text-right"
                        >
                          {String(hr).padStart(2, '0')}:00
                        </div>
                      ))}
                    </div>

                    {/* Day Columns */}
                    {timeGridDays.map((d, dayIdx) => {
                      const rawItems = scheduledByDay.get(d.dayKey) ?? [];
                      const timedItems = rawItems
                        .filter(
                          (it) =>
                            !(
                              gesture &&
                              gesture.mode !== 'create-drag' &&
                              gesture.itemId === it.id &&
                              gesture.dayIdx !== dayIdx
                            )
                        )
                        .map((it) => {
                          const isActive =
                            gesture &&
                            gesture.mode !== 'create-drag' &&
                            gesture.itemId === it.id;
                          const dueDate = it.due_at ? new Date(it.due_at) : null;
                          const origStart = dueDate
                            ? dueDate.getHours() * 60 + dueDate.getMinutes()
                            : 9 * 60;
                          const origDur = durations[it.id] ?? 60;
                          return {
                            data: it,
                            startMins: isActive ? gesture.startMins : origStart,
                            durationMins: isActive
                              ? gesture.durationMins
                              : origDur,
                          };
                        });

                      // Include event moved into this column during gesture
                      if (
                        gesture &&
                        gesture.mode !== 'create-drag' &&
                        gesture.itemId &&
                        gesture.dayIdx === dayIdx &&
                        !timedItems.some((t) => t.data.id === gesture.itemId)
                      ) {
                        const movedItem = items.find(
                          (i) => i.id === gesture.itemId
                        );
                        if (movedItem) {
                          timedItems.push({
                            data: movedItem,
                            startMins: gesture.startMins,
                            durationMins: gesture.durationMins,
                          });
                        }
                      }

                      const positioned = computeOverlapLayout(timedItems);
                      const timedGcalEvents = (
                        eventsByDay.get(d.dayKey) ?? []
                      ).filter((ev) => !ev.is_all_day);

                      return (
                        <div
                          key={d.dayKey}
                          onPointerDown={(e) =>
                            startCreateDrag(e, dayIdx, d.dayKey)
                          }
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDropTarget(d.dayKey);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const rect = e.currentTarget.getBoundingClientRect();
                            const mins = Math.max(
                              0,
                              Math.min(
                                23 * 60 + 45,
                                Math.floor(
                                  (((e.clientY - rect.top) / HOUR_HEIGHT) * 60) /
                                    15
                                ) * 15
                              )
                            );
                            handleDropOnDay(d.dayKey, minsToHHMM(mins));
                          }}
                          className="relative cursor-crosshair border-l border-[var(--border-hairline)]"
                        >
                          {/* Hourly Background Gridlines */}
                          {Array.from(
                            { length: END_HOUR - START_HOUR },
                            (_, idx) => START_HOUR + idx
                          ).map((hr) => (
                            <div
                              key={hr}
                              style={{ height: `${HOUR_HEIGHT}px` }}
                              className="border-b border-[var(--border-hairline)]/50"
                            />
                          ))}

                          {/* Current Time Indicator Line on Today */}
                          {d.dayKey === todayKey ? (
                            <div
                              style={{
                                top: `${(nowMinutes / 60) * HOUR_HEIGHT}px`,
                              }}
                              className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                            >
                              <span className="-ml-1 h-2 w-2 rounded-full bg-[var(--accent-terracotta)]" />
                              <div className="h-[1.5px] flex-1 bg-[var(--accent-terracotta)]" />
                            </div>
                          ) : null}

                          {/* Live Create-Drag Preview Block */}
                          {gesture?.mode === 'create-drag' &&
                          gesture.dayIdx === dayIdx ? (
                            <div
                              style={{
                                top: `${(gesture.startMins / 60) * HOUR_HEIGHT}px`,
                                height: `${Math.max(
                                  18,
                                  (gesture.durationMins / 60) * HOUR_HEIGHT
                                )}px`,
                              }}
                              className="pointer-events-none absolute inset-x-1 z-20 rounded-lg border border-[var(--accent-sage)] bg-[var(--accent-sage)]/25 px-2 py-1 font-mono text-[10px] text-[var(--ink-primary)]"
                            >
                              New ·{' '}
                              {formatTimeRange(
                                gesture.startMins,
                                gesture.durationMins
                              )}
                            </div>
                          ) : null}

                          {/* Google Calendar Timed Events */}
                          {timedGcalEvents.map((ev) => {
                            const s = new Date(ev.start_at);
                            const eDate = new Date(ev.end_at);
                            const sMins = s.getHours() * 60 + s.getMinutes();
                            const dur = Math.max(
                              30,
                              Math.round((eDate.getTime() - s.getTime()) / 60000)
                            );
                            return (
                              <div
                                key={ev.id}
                                onPointerDown={(e) => e.stopPropagation()}
                                style={{
                                  top: `${(sMins / 60) * HOUR_HEIGHT}px`,
                                  height: `${Math.max(
                                    22,
                                    (dur / 60) * HOUR_HEIGHT
                                  )}px`,
                                }}
                                className="absolute inset-x-1 z-10 overflow-hidden rounded-lg border border-[var(--accent-sage)]/60 bg-[var(--accent-sage)]/15 px-2 py-1 font-mono text-[10px] text-[var(--accent-sage)]"
                              >
                                <p className="truncate font-medium">
                                  {ev.title}
                                </p>
                                <p className="text-[9px] opacity-80">
                                  {formatTimeRange(sMins, dur)}
                                </p>
                              </div>
                            );
                          })}

                          {/* Interactive 2D Draggable & All-Edge Resizable Deadline Blocks */}
                          {positioned.map((block) => {
                            const item = block.data;
                            const topPx = (block.startMins / 60) * HOUR_HEIGHT;
                            const heightPx = Math.max(
                              22,
                              (block.durationMins / 60) * HOUR_HEIGHT
                            );
                            const widthPct = 100 / block.totalCols;
                            const leftPct = block.col * widthPct;
                            const cursor = hoverCursors[item.id] ?? 'grab';
                            const isActive = gesture?.itemId === item.id;

                            return (
                              <div
                                key={item.id}
                                onPointerMove={(e) => {
                                  const nextCursor = detectEdgeCursor(e);
                                  if (hoverCursors[item.id] !== nextCursor) {
                                    setHoverCursors((prev) => ({
                                      ...prev,
                                      [item.id]: nextCursor,
                                    }));
                                  }
                                }}
                                onPointerDown={(e) =>
                                  startEventGesture(
                                    e,
                                    item,
                                    dayIdx,
                                    block.startMins,
                                    block.durationMins
                                  )
                                }
                                style={{
                                  top: `${topPx}px`,
                                  height: `${heightPx}px`,
                                  left: `calc(${leftPct}% + 2px)`,
                                  width: `calc(${widthPct}% - 4px)`,
                                  cursor: isActive ? 'grabbing' : cursor,
                                }}
                                title="Drag edges to resize · Drag center to move · Click to edit"
                                className={`absolute z-10 flex flex-col justify-between overflow-hidden rounded-lg border px-2 py-1 font-mono text-[10px] transition-colors ${
                                  isActive
                                    ? 'z-30 border-[var(--accent-gold)] bg-[var(--bg-surface)]'
                                    : item.is_completed
                                      ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 text-[var(--ink-muted)] line-through'
                                      : 'border-[var(--accent-peach)] bg-[var(--bg-surface)]/95 text-[var(--ink-primary)]'
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onToggleComplete(item);
                                    }}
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
                                </div>
                                {heightPx >= 36 ? (
                                  <span className="truncate text-[9px] text-[var(--accent-peach)]">
                                    {formatTimeRange(
                                      block.startMins,
                                      block.durationMins
                                    )}
                                  </span>
                                ) : null}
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
                  No unscheduled deadlines. Drag a calendar item here to
                  unschedule it.
                </p>
              ) : (
                unscheduledTasks.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onClick={() => openEditDeadline(item)}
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
        /* Timeline / Compact Rail View */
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
                            <span className="rounded-md bg-[var(--accent-sage)]/15 px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent-sage)]">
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
      </>
      )}
    </div>
  );
});
