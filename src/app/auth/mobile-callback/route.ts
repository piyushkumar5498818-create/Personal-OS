import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const deepLink = `com.personalos.app://auth/callback${requestUrl.search}`;
  const intentUrl = `intent://auth/callback${requestUrl.search}#Intent;scheme=com.personalos.app;package=com.personalos.app;end`;
  const safeHref = intentUrl.replace(/"/g, '&quot;');
  const safeFallback = deepLink.replace(/"/g, '&quot;');

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Returning to Personal OS…</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #1B1815; color: #F2EFE9; display: flex; min-height: 100vh; align-items: center; justify-content: center; margin: 0; padding: 24px; text-align: center; }
      a { display: inline-block; margin-top: 16px; padding: 12px 22px; background: #5C6E4E; color: #F6F2E9; text-decoration: none; font-size: 15px; font-weight: 600; }
      .sub { margin-top: 12px; font-size: 12px; color: #9E978E; }
    </style>
  </head>
  <body>
    <div>
      <p>Sign-in complete. Tap below if Personal OS doesn't open automatically:</p>
      <a href="${safeHref}">Open Personal OS</a>
      <p class="sub"><a href="${safeFallback}" style="background:transparent;color:#9E978E;padding:4px 8px;font-size:12px;">Fallback link</a></p>
    </div>
    <script>
      window.location.href = ${JSON.stringify(intentUrl)};
    </script>
  </body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
