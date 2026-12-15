import { NextResponse } from 'next/server';
import {
  applyGcalTokenCookies,
  callGoogleCalendarWithRefresh,
  clearGcalTokenCookies,
  getRollingWindowUtc,
  normalizeGoogleEvent,
  type GoogleRawEvent,
} from '@/lib/gcal/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function requireAuthenticatedUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function GET() {
  const user = await requireAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { timeMin, timeMax } = getRollingWindowUtc();
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });

  const { response, refreshed, hasCredentials } =
    await callGoogleCalendarWithRefresh(
      `/calendars/primary/events?${params.toString()}`,
      { method: 'GET' }
    );

  if (!hasCredentials || !response) {
    return NextResponse.json({ connected: false, events: [] });
  }

  if (response.status === 401 || response.status === 403) {
    const res = NextResponse.json({ connected: false, events: [] });
    clearGcalTokenCookies(res);
    return res;
  }

  if (!response.ok) {
    return NextResponse.json(
      { connected: true, error: 'Failed to fetch Google Calendar events.' },
      { status: response.status }
    );
  }

  const payload = (await response.json()) as { items?: GoogleRawEvent[] };
  const events = (payload.items ?? [])
    .map(normalizeGoogleEvent)
    .filter((event): event is NonNullable<typeof event> => event !== null);

  const jsonResponse = NextResponse.json({
    connected: true,
    events,
    fetched_at: new Date().toISOString(),
  });

  if (refreshed) {
    applyGcalTokenCookies(jsonResponse, refreshed);
  }

  return jsonResponse;
}

interface UpsertEventBody {
  title?: string;
  body?: string;
  due_at?: string;
  gcal_event_id?: string | null;
}

export async function POST(request: Request) {
  const user = await requireAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const input = (await request.json()) as UpsertEventBody;
  if (!input.due_at || !input.title?.trim()) {
    return NextResponse.json(
      { error: 'Both title and due_at are required.' },
      { status: 400 }
    );
  }

  const startMs = Date.parse(input.due_at);
  if (Number.isNaN(startMs)) {
    return NextResponse.json({ error: 'Invalid due_at.' }, { status: 400 });
  }

  const startIso = new Date(startMs).toISOString();
  const endIso = new Date(startMs + 30 * 60 * 1000).toISOString();

  const eventBody = JSON.stringify({
    summary: input.title.trim(),
    description: input.body?.trim() ?? '',
    start: { dateTime: startIso },
    end: { dateTime: endIso },
  });

  const headers = { 'Content-Type': 'application/json' };
  let targetPath = '/calendars/primary/events';
  let method: 'POST' | 'PATCH' = 'POST';

  if (input.gcal_event_id) {
    targetPath = `/calendars/primary/events/${encodeURIComponent(
      input.gcal_event_id
    )}`;
    method = 'PATCH';
  }

  let result = await callGoogleCalendarWithRefresh(targetPath, {
    method,
    headers,
    body: eventBody,
  });

  // If the previously linked Google event was deleted externally (404/410), recreate it.
  if (
    method === 'PATCH' &&
    result.response &&
    (result.response.status === 404 || result.response.status === 410)
  ) {
    result = await callGoogleCalendarWithRefresh('/calendars/primary/events', {
      method: 'POST',
      headers,
      body: eventBody,
    });
  }

  if (!result.hasCredentials || !result.response) {
    return NextResponse.json({ connected: false }, { status: 401 });
  }

  if (result.response.status === 401 || result.response.status === 403) {
    const res = NextResponse.json({ connected: false }, { status: 401 });
    clearGcalTokenCookies(res);
    return res;
  }

  if (!result.response.ok) {
    return NextResponse.json(
      { error: 'Failed to sync task with Google Calendar.' },
      { status: result.response.status }
    );
  }

  const raw = (await result.response.json()) as GoogleRawEvent;
  const normalized = normalizeGoogleEvent(raw);

  const jsonResponse = NextResponse.json({
    connected: true,
    gcal_event_id: raw.id,
    event: normalized,
  });

  if (result.refreshed) {
    applyGcalTokenCookies(jsonResponse, result.refreshed);
  }

  return jsonResponse;
}

export async function DELETE(request: Request) {
  const user = await requireAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const clearSession = url.searchParams.get('clearSession') === '1';
  if (clearSession) {
    const res = NextResponse.json({ cleared: true });
    clearGcalTokenCookies(res);
    return res;
  }

  const eventId = url.searchParams.get('eventId');
  if (!eventId) {
    return NextResponse.json(
      { error: 'eventId query parameter is required.' },
      { status: 400 }
    );
  }

  const { response, refreshed, hasCredentials } =
    await callGoogleCalendarWithRefresh(
      `/calendars/primary/events/${encodeURIComponent(eventId)}`,
      { method: 'DELETE' }
    );

  if (!hasCredentials || !response) {
    return NextResponse.json({ connected: false, deleted: false });
  }

  if (
    response.ok ||
    response.status === 404 ||
    response.status === 410
  ) {
    const jsonResponse = NextResponse.json({ connected: true, deleted: true });
    if (refreshed) {
      applyGcalTokenCookies(jsonResponse, refreshed);
    }
    return jsonResponse;
  }

  if (response.status === 401 || response.status === 403) {
    const res = NextResponse.json({ connected: false, deleted: false });
    clearGcalTokenCookies(res);
    return res;
  }

  return NextResponse.json(
    { error: 'Failed to delete Google Calendar event.' },
    { status: response.status }
  );
}
