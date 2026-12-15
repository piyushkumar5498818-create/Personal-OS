import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

export async function startGoogleOAuth(options?: {
  includeCalendar?: boolean;
}): Promise<void> {
  const includeCalendar = options?.includeCalendar ?? false;
  const supabase = getSupabaseBrowserClient();

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: includeCalendar
      ? {
          redirectTo: `${window.location.origin}/auth/callback`,
          scopes: GCAL_SCOPE,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        }
      : {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
  });

  if (error) {
    throw error;
  }
}

export async function startGoogleCalendarOAuth(): Promise<void> {
  return startGoogleOAuth({ includeCalendar: true });
}
