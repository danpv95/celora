'use server';

import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { users } from '@/db/schema';
import {
  type DevBypassRole,
  isDevBypassAllowed,
  setDevBypassCookie,
  clearDevBypassCookie,
} from '@/lib/auth/dev-bypass';

const ROLE_EMAILS: Record<DevBypassRole, string> = {
  owner: 'owner@dev.local',
  lead: 'lead@dev.local',
  consultor: 'consultor@dev.local',
  platform_admin: 'platform@dev.local',
};

export async function setDevSession(role: DevBypassRole) {
  if (!isDevBypassAllowed()) {
    throw new Error('Dev bypass not allowed in this environment');
  }

  const email = ROLE_EMAILS[role];
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) {
    throw new Error(`Dev user not seeded: ${email}`);
  }
  if (user.role !== role) {
    throw new Error(`Role mismatch: seed has ${user.role}, requested ${role}`);
  }

  await setDevBypassCookie({
    userId: user.id,
    email: user.email,
    role,
    tenantId: user.tenantId,
    issuedAt: Date.now(),
  });

  redirect(role === 'platform_admin' ? '/platform' : '/hoy');
}

export async function clearDevSession() {
  await clearDevBypassCookie();
  redirect('/dev/login');
}
