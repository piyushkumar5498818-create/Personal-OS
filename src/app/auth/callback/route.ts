import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { applyGcalTokenCookies } from '@/lib/gcal/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const tokenHash = requestUrl.searchParams.get('token_hash');
  const type = requestUrl.searchParams.get('type') as EmailOtpType | null;
  const nextPath = requestUrl.searchParams.get('next') ?? '/';
  const safeNext = nextPath.startsWith('/') ? nextPath : '/';

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(
        new URL(safeNext, requestUrl.origin)
      );

      if (data.session?.provider_token || data.session?.provider_refresh_token) {
        applyGcalTokenCookies(response, {
          accessToken: data.session.provider_token ?? null,
          refreshToken: data.session.provider_refresh_token ?? null,
          expiresAt: data.session.provider_token
            ? Date.now() + 55 * 60 * 1000
            : null,
        });
      }

      return response;
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
    }
  }

  return NextResponse.redirect(
    new URL('/?auth_error=signin_failed', requestUrl.origin)
  );
}
