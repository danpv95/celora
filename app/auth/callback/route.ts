import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const origin = new URL(request.url).origin;

  if (!code) {
    return NextResponse.redirect(`${origin}/login`);
  }

  const supabase = await getSupabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/login`);
  }

  // Detect flow type: magic link flows go to /hoy, invite/reset go to /login
  const type = searchParams.get('type');
  if (type === 'magiclink') {
    return NextResponse.redirect(`${origin}/hoy`);
  }

  // invite or recovery — prompt re-login with fresh password
  return NextResponse.redirect(`${origin}/login?activated=1`);
}
