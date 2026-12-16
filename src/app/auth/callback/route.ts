import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { applyGcalTokenCookies } from '@/lib/gcal/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const appRedirect = requestUrl.searchParams.get('app_redirect') === '1';

  if (appRedirect) {
    const deepLink = `com.personalos.app://auth/callback${requestUrl.search}`;
    const safeHref = deepLink.replace(/"/g, '&quot;');
    const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Returning to Personal OS…</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #1B1815; color: #F2EFE9; display: flex; min-height: 100vh; align-items: center; justify-content: center; margin: 0; padding: 24px; text-align: center; }
      a { display: inline-block; margin-top: 16px; padding: 10px 18px; background: #5C6E4E; color: #F6F2E9; text-decoration: none; font-size: 14px; font-weight: 500; }
    </style>
  </head>
  <body>
    <div>
      <p>Sign-in complete. Returning to Personal OS…</p>
      <a href="${safeHref}">Open Personal OS</a>
    </div>
    <script>
      window.location.replace(${JSON.stringify(deepLink)});
    </script>
  </body>
</html>`;
    return new NextResponse(html, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }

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
