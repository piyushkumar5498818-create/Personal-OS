import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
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
