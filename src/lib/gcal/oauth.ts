import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

export async function startGoogleCalendarOAuth(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      scopes: GCAL_SCOPE,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });

  if (error) {
    throw error;
  }
}
