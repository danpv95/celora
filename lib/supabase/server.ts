import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getRememberMe } from '@/lib/auth/remember-me';

export async function getSupabaseServer() {
  const cookieStore = await cookies();
  const rememberMe = await getRememberMe();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              const maxAge = rememberMe ? 60 * 60 * 24 * 30 : 0;
              cookieStore.set(name, value, { ...options, maxAge });
            });
          } catch {
            // setAll called from Server Component — middleware handles refresh
          }
        },
      },
    },
  );
}
