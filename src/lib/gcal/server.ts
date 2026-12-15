import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import type { CalendarEvent } from '@/lib/types/item';

const ACCESS_COOKIE = 'pos_gcal_access';
const REFRESH_COOKIE = 'pos_gcal_refresh';
const EXPIRES_COOKIE = 'pos_gcal_expires_at';

const GCAL_API_BASE = 'https://www.googleapis.com/calendar/v3';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

const COOKIE_BASE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

export interface RefreshedTokenPayload {
  accessToken: string;
  expiresAt: number;
  refreshToken?: string;
}

export function applyGcalTokenCookies(
  response: NextResponse,
  tokens: {
    accessToken?: string | null;
    refreshToken?: string | null;
    expiresAt?: number | null;
  }
): void {
  if (tokens.accessToken) {
    response.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
      ...COOKIE_BASE_OPTIONS,
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  if (tokens.refreshToken) {
    response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
      ...COOKIE_BASE_OPTIONS,
      maxAge: 60 * 60 * 24 * 180,
    });
  }
  if (tokens.expiresAt) {
    response.cookies.set(EXPIRES_COOKIE, String(tokens.expiresAt), {
      ...COOKIE_BASE_OPTIONS,
      maxAge: 60 * 60 * 24 * 30,
    });
  }
}

export function clearGcalTokenCookies(response: NextResponse): void {
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
  response.cookies.delete(EXPIRES_COOKIE);
}

async function refreshGoogleAccessToken(
  refreshToken: string
): Promise<RefreshedTokenPayload | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret || !refreshToken) {
    return null;
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
  });

  if (!res.ok) {
    return null;
  }

  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
  };

  if (!json.access_token) {
    return null;
  }

  const expiresInMs = (json.expires_in ?? 3500) * 1000;
  return {
    accessToken: json.access_token,
    expiresAt: Date.now() + expiresInMs,
    refreshToken: json.refresh_token,
  };
}

export async function getGcalAuthContext(): Promise<{
  accessToken: string | null;
  refreshToken: string | null;
  refreshed: RefreshedTokenPayload | null;
}> {
  const store = await cookies();
  const accessToken = store.get(ACCESS_COOKIE)?.value ?? null;
  const refreshToken = store.get(REFRESH_COOKIE)?.value ?? null;
  const expiresAtRaw = store.get(EXPIRES_COOKIE)?.value;
  const expiresAt = expiresAtRaw ? Number(expiresAtRaw) : 0;

  const isFresh = Boolean(
    accessToken && (!expiresAt || expiresAt > Date.now() + 60_000)
  );

  if (isFresh && accessToken) {
    return { accessToken, refreshToken, refreshed: null };
  }

  if (refreshToken) {
    const refreshed = await refreshGoogleAccessToken(refreshToken);
    if (refreshed) {
      return {
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken ?? refreshToken,
        refreshed,
      };
    }
  }

  return { accessToken, refreshToken, refreshed: null };
}

export async function callGoogleCalendarWithRefresh(
  path: string,
  init: RequestInit
): Promise<{
  response: Response | null;
  refreshed: RefreshedTokenPayload | null;
  hasCredentials: boolean;
}> {
  const ctx = await getGcalAuthContext();
  if (!ctx.accessToken) {
    return { response: null, refreshed: null, hasCredentials: false };
  }

  let refreshed = ctx.refreshed;
  let token = ctx.accessToken;

  const doFetch = (bearer: string) =>
    fetch(`${GCAL_API_BASE}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        ...(init.headers ?? {}),
        Authorization: `Bearer ${bearer}`,
      },
    });

  let res = await doFetch(token);

  if (res.status === 401 && ctx.refreshToken) {
    const retryTokens = await refreshGoogleAccessToken(ctx.refreshToken);
    if (retryTokens) {
      refreshed = retryTokens;
      token = retryTokens.accessToken;
      res = await doFetch(token);
    }
  }

  return { response: res, refreshed, hasCredentials: true };
}

export interface GoogleRawEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  status?: string;
  updated?: string;
  start?: {
    dateTime?: string;
    date?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
  };
}

export function normalizeGoogleEvent(raw: GoogleRawEvent): CalendarEvent | null {
  if (!raw.id || raw.status === 'cancelled') {
    return null;
  }

  const startAt = raw.start?.dateTime ?? raw.start?.date;
  const endAt = raw.end?.dateTime ?? raw.end?.date ?? startAt;
  if (!startAt || !endAt) {
    return null;
  }

  return {
    id: raw.id,
    title: raw.summary?.trim() || '(Untitled event)',
    description: raw.description ?? '',
    start_at: startAt,
    end_at: endAt,
    is_all_day: Boolean(raw.start?.date && !raw.start?.dateTime),
    location: raw.location ?? null,
    html_link: raw.htmlLink ?? null,
    status: raw.status ?? 'confirmed',
    updated_at: raw.updated ?? new Date().toISOString(),
  };
}

export function getRollingWindowUtc(): { timeMin: string; timeMax: string } {
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return {
    timeMin: new Date(now - sevenDaysMs).toISOString(),
    timeMax: new Date(now + thirtyDaysMs).toISOString(),
  };
}
