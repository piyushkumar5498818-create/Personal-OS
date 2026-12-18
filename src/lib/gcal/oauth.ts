import type { User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { getApiBaseUrl } from '@/lib/api/base-url';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

export function getAuthCallbackRedirectUrl(): string {
  if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
    return `${getApiBaseUrl()}/auth/mobile-callback`;
  }
  return `${window.location.origin}/auth/callback`;
}

export async function startGoogleOAuth(options?: {
  includeCalendar?: boolean;
}): Promise<void> {
  const includeCalendar = options?.includeCalendar ?? false;
  const supabase = getSupabaseBrowserClient();
  const isNative = typeof window !== 'undefined' && Capacitor.isNativePlatform();
  const redirectTo = getAuthCallbackRedirectUrl();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: includeCalendar
      ? {
          redirectTo,
          skipBrowserRedirect: isNative,
          scopes: GCAL_SCOPE,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        }
      : {
          redirectTo,
          skipBrowserRedirect: isNative,
        },
  });

  if (error) {
    throw error;
  }

  if (isNative && data?.url) {
    const nativeBridge = (
      window as unknown as {
        PersonalOSNative?: { openExternalUrl?: (url: string) => void };
      }
    ).PersonalOSNative;
    if (nativeBridge?.openExternalUrl) {
      nativeBridge.openExternalUrl(data.url);
    } else {
      window.open(data.url, '_blank');
    }
  }
}

export async function startGoogleCalendarOAuth(): Promise<void> {
  return startGoogleOAuth({ includeCalendar: true });
}

export function getLinkedProviders(user: User | null): {
  email: boolean;
  google: boolean;
} {
  if (!user) return { email: false, google: false };
  const providers = new Set(
    (user.identities ?? []).map((identity) => identity.provider)
  );
  return {
    email: providers.has('email') || Boolean(user.email),
    google: providers.has('google'),
  };
}

export async function linkGoogleIdentity(options?: {
  includeCalendar?: boolean;
}): Promise<void> {
  const includeCalendar = options?.includeCalendar ?? false;
  const supabase = getSupabaseBrowserClient();
  const isNative = typeof window !== 'undefined' && Capacitor.isNativePlatform();
  const redirectTo = getAuthCallbackRedirectUrl();

  const { data, error } = await supabase.auth.linkIdentity({
    provider: 'google',
    options: includeCalendar
      ? {
          redirectTo,
          skipBrowserRedirect: isNative,
          scopes: GCAL_SCOPE,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        }
      : {
          redirectTo,
          skipBrowserRedirect: isNative,
        },
  });

  if (error) {
    throw error;
  }

  if (isNative && data?.url) {
    const nativeBridge = (
      window as unknown as {
        PersonalOSNative?: { openExternalUrl?: (url: string) => void };
      }
    ).PersonalOSNative;
    if (nativeBridge?.openExternalUrl) {
      nativeBridge.openExternalUrl(data.url);
    } else {
      window.open(data.url, '_blank');
    }
  }
}
