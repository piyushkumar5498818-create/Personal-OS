import { apiUrl } from '@/lib/api/base-url';
import {
  removeCachedCalendarEvent,
  replaceCachedCalendarEvents,
  updateLocalItem,
  upsertCachedCalendarEvent,
} from '@/lib/db/indexeddb';
import type { CalendarEvent, Item } from '@/lib/types/item';

export interface FetchCalendarResult {
  connected: boolean;
  events: CalendarEvent[] | null;
}

export async function fetchRemoteCalendarEvents(): Promise<FetchCalendarResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { connected: false, events: null };
  }

  try {
    const res = await fetch(apiUrl('/api/gcal/events'), {
      method: 'GET',
      cache: 'no-store',
    });

    if (!res.ok) {
      return { connected: false, events: null };
    }

    const data = (await res.json()) as {
      connected?: boolean;
      events?: CalendarEvent[];
    };

    if (!data.connected) {
      return { connected: false, events: [] };
    }

    const events = Array.isArray(data.events) ? data.events : [];
    await replaceCachedCalendarEvents(events);
    return { connected: true, events };
  } catch {
    return { connected: false, events: null };
  }
}

export interface SyncTaskCalendarResult {
  connected: boolean;
  gcalEventId: string | null;
  event?: CalendarEvent | null;
  deleted?: boolean;
}

/**
 * Creates, updates, or deletes the Google Calendar event linked to a task
 * and persists the resulting gcal_event_id to IndexedDB.
 */
export async function syncTaskWithGoogleCalendar(
  item: Item
): Promise<SyncTaskCalendarResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { connected: false, gcalEventId: item.gcal_event_id };
  }

  const shouldHaveEvent =
    item.deleted_at === null &&
    item.type === 'task' &&
    item.sync_to_gcal &&
    Boolean(item.due_at);

  if (!shouldHaveEvent) {
    if (!item.gcal_event_id) {
      return { connected: true, gcalEventId: null };
    }

    try {
      const res = await fetch(
        apiUrl(
          `/api/gcal/events?eventId=${encodeURIComponent(item.gcal_event_id)}`
        ),
        { method: 'DELETE' }
      );
      if (!res.ok) {
        return { connected: false, gcalEventId: item.gcal_event_id };
      }

      const data = (await res.json()) as {
        connected?: boolean;
        deleted?: boolean;
      };

      if (!data.connected) {
        return { connected: false, gcalEventId: item.gcal_event_id };
      }

      await removeCachedCalendarEvent(item.gcal_event_id);
      await updateLocalItem(item.id, { gcal_event_id: null });
      return { connected: true, gcalEventId: null, deleted: true };
    } catch {
      return { connected: false, gcalEventId: item.gcal_event_id };
    }
  }

  try {
    const res = await fetch(apiUrl('/api/gcal/events'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: item.title,
        body: item.body,
        due_at: item.due_at,
        gcal_event_id: item.gcal_event_id,
      }),
    });

    if (!res.ok) {
      return { connected: false, gcalEventId: item.gcal_event_id };
    }

    const data = (await res.json()) as {
      connected?: boolean;
      gcal_event_id?: string;
      event?: CalendarEvent | null;
    };

    if (!data.connected || !data.gcal_event_id) {
      return { connected: false, gcalEventId: item.gcal_event_id };
    }

    if (data.event) {
      await upsertCachedCalendarEvent(data.event);
    }

    if (data.gcal_event_id !== item.gcal_event_id) {
      await updateLocalItem(item.id, { gcal_event_id: data.gcal_event_id });
    }

    return {
      connected: true,
      gcalEventId: data.gcal_event_id,
      event: data.event ?? null,
    };
  } catch {
    return { connected: false, gcalEventId: item.gcal_event_id };
  }
}
