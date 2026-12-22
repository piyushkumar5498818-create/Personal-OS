import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  let body: {
    testerName?: string;
    email?: string;
    platform?: string;
    rating?: number;
    message?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const message = (body.message ?? '').trim();
  if (!message) {
    return NextResponse.json(
      { error: 'Please enter feedback or a bug description.' },
      { status: 400 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ ok: true, stored: 'local-only' });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    const { error } = await supabase.from('feedback').insert({
      tester_name: (body.testerName ?? 'Anonymous').trim().slice(0, 80),
      email: (body.email ?? '').trim().slice(0, 120) || null,
      platform: (body.platform ?? 'Web').trim().slice(0, 40),
      rating: Math.min(5, Math.max(1, Number(body.rating) || 5)),
      message: message.slice(0, 2000),
    });

    if (error) {
      return NextResponse.json({
        ok: true,
        stored: 'local-only',
        note: error.message,
      });
    }

    return NextResponse.json({ ok: true, stored: 'supabase' });
  } catch {
    return NextResponse.json({ ok: true, stored: 'local-only' });
  }
}
