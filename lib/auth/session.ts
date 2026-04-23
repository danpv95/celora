import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, type User } from '@/db/schema';
import { getSupabaseServer } from '@/lib/supabase/server';
import { getDevBypassPayload, type DevBypassRole } from '@/lib/auth/dev-bypass';

export type SessionSource = 'dev-bypass' | 'supabase';

export type Session = {
  user: User;
  source: SessionSource;
  role: DevBypassRole;
};

export async function getSession(): Promise<Session | null> {
  const bypass = await getDevBypassPayload();
  if (bypass) {
    const [user] = await db.select().from(users).where(eq(users.id, bypass.userId)).limit(1);
    if (!user) return null;
    return { user, source: 'dev-bypass', role: bypass.role };
  }

  const supabase = await getSupabaseServer();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();
  if (!authUser) return null;

  const [user] = await db.select().from(users).where(eq(users.id, authUser.id)).limit(1);
  if (!user) return null;
  return { user, source: 'supabase', role: user.role as DevBypassRole };
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new Error('Unauthenticated');
  return session;
}

export async function requireRole(...allowed: DevBypassRole[]): Promise<Session> {
  const session = await requireSession();
  if (!allowed.includes(session.role)) {
    throw new Error(`Forbidden: role ${session.role} not in [${allowed.join(', ')}]`);
  }
  return session;
}
