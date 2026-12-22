import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  // Delete user-owned rows under RLS
  await supabase.from('items').delete().eq('user_id', user.id);
  await supabase.from('folders').delete().eq('user_id', user.id);
  await supabase.from('profiles').delete().eq('id', user.id);

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (serviceKey && supabaseUrl) {
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
    if (deleteErr) {
      return NextResponse.json(
        { error: 'Data deleted, but auth user removal failed.' },
        { status: 500 }
      );
    }
  }

  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
