'use client';

import { memo, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  ExternalLink,
  MapPin,
  RefreshCw,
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
  onRefreshCalendar: () => void;
  onOpenAuth: () => void;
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

export const AgendaView = memo(function AgendaView({
  items,
  nowMs,
  calendarEvents,
  gcalConnected,
  gcalLoading,
  isSignedIn,
  searchQuery,
  onRefreshCalendar,
  onOpenAuth,
  onToggleComplete,
  onUpdate,
  onDelete,
}: AgendaViewProps) {
  const [connecting, setConnecting] = useState(false);
  const q = searchQuery.trim().toLowerCase();

  const { todayEntries, upcomingEntries, todayLabel, todayCounts } =
    useMemo(() => {
      const now = new Date();
      const { startMs, endMs, dayKey } = getLocalDayBounds(now);
      const linkedEventIds = new Set(
        items
          .map((item) => item.gcal_event_id)
          .filter((id): id is string => Boolean(id))
      );

      const matchesSearch = (title: string, body: string) => {
        if (!q) return true;
        return (
          title.toLowerCase().includes(q) || body.toLowerCase().includes(q)
        );
      };

      const todayList: TimelineEntry[] = [];
      const upcomingList: TimelineEntry[] = [];
      let eventCount = 0;
      let taskCount = 0;
      let quickCount = 0;

      for (const event of calendarEvents) {
        if (linkedEventIds.has(event.id)) continue;
        if (!matchesSearch(event.title, event.description)) continue;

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

        if (item.type === 'task' && item.due_at) {
          const dueMs = Date.parse(item.due_at);
          if (Number.isNaN(dueMs)) continue;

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
        upcomingEntries: upcomingList.slice(0, 25),
        todayLabel: formatAgendaDayLabel(now),
        todayCounts: {
          events: eventCount,
          tasks: taskCount,
          quick: quickCount,
        },
      };
    }, [calendarEvents, items, q]);

  async function handleConnectCalendar() {
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    setConnecting(true);
    try {
      await startGoogleCalendarOAuth();
    } catch {
      setConnecting(false);
    }
  }

  function renderEventRow(event: CalendarEvent, showDate: boolean) {
    const timeLabel = event.is_all_day
      ? showDate
        ? event.start_at
        : 'ALL DAY'
      : showDate
        ? `${formatTimestamp(event.start_at)} ${formatClockTime(event.start_at)}`
        : `${formatClockTime(event.start_at)}-${formatClockTime(event.end_at)}`;

    return (
      <div
        style={{
          paddingLeft: 'var(--row-px)',
          paddingRight: 'var(--row-px)',
          paddingTop: 'var(--row-py)',
          paddingBottom: 'var(--row-py)',
        }}
        className="flex items-start gap-3.5 transition-colors hover:bg-[var(--bg-surface)]"
      >
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-[var(--accent-peach)]"
        >
          <Calendar className="h-3.5 w-3.5 stroke-[1.5]" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="break-words text-sm font-medium leading-snug text-[var(--ink-primary)]">
              {event.title}
            </p>
            <span className="shrink-0 font-mono text-[11px] text-[var(--ink-muted)]">
              {timeLabel}
            </span>
          </div>

          {event.location || event.description ? (
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
              {event.location ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0 stroke-[1.5]" />
                  <span className="truncate">{event.location}</span>
                </span>
              ) : null}
              {event.description ? (
                <span className="line-clamp-1">{event.description}</span>
              ) : null}
            </div>
          ) : null}
        </div>

        {event.html_link ? (
          <a
            href={event.html_link}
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-gap)' }}>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-3">
        <div>
          <h2 className="font-serif text-base font-medium tracking-tight text-[var(--ink-primary)]">
            Today
          </h2>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
            {todayLabel} · {todayCounts.events} events · {todayCounts.tasks}{' '}
            due · {todayCounts.quick} quick
          </p>
        </div>

        {gcalConnected ? (
          <button
            type="button"
            onClick={onRefreshCalendar}
            disabled={gcalLoading}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent px-3 font-mono text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 stroke-[1.5] ${
                gcalLoading
                  ? 'animate-spin text-[var(--accent-gold)]'
                  : 'text-[var(--accent-sage)]'
              }`}
            />
            <span>{gcalLoading ? 'Syncing' : 'Sync Cal'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleConnectCalendar()}
            disabled={connecting}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--accent-sage)] bg-[var(--accent-sage)] px-3 text-xs font-medium text-[var(--on-accent)] hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sage)]"
          >
            <CalendarPlus className="h-4 w-4 stroke-[1.5]" />
            <span>
              {connecting ? 'Connecting...' : 'Connect Google Calendar'}
            </span>
          </button>
        )}
      </div>

      {todayEntries.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-8 text-center">
          <p className="font-serif text-base text-[var(--ink-primary)]">
            Clear schedule for today.
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
            Schedule a task with a due time or jot a quick note to see it here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          {todayEntries.map((entry) =>
            entry.kind === 'event' ? (
              <div key={entry.key}>{renderEventRow(entry.event, false)}</div>
            ) : (
              <ItemRow
                key={entry.key}
                item={entry.item}
                nowMs={nowMs}
                onToggleComplete={onToggleComplete}
                onUpdate={onUpdate}
                onDelete={onDelete}
              />
            )
          )}
        </div>
      )}

      {upcomingEntries.length > 0 ? (
        <div className="space-y-2">
          <h3 className="px-0.5 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
            Upcoming (+30d window)
          </h3>
          <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            {upcomingEntries.map((entry) =>
              entry.kind === 'event' ? (
                <div key={entry.key}>{renderEventRow(entry.event, true)}</div>
              ) : (
                <ItemRow
                  key={entry.key}
                  item={entry.item}
                  onToggleComplete={onToggleComplete}
                  onUpdate={onUpdate}
                  onDelete={onDelete}
                />
              )
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
});
