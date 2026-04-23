'use server';

import { redirect } from 'next/navigation';
import { getSupabaseServer } from '@/lib/supabase/server';
import { clearDevBypassCookie } from '@/lib/auth/dev-bypass';
import type { SessionSource } from '@/lib/auth/session';

export async function logout(source: SessionSource) {
  if (source === 'dev-bypass') {
    await clearDevBypassCookie();
  } else {
    const supabase = await getSupabaseServer();
    await supabase.auth.signOut();
  }
  redirect('/login');
}
