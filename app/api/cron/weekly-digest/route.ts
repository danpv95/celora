export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { and, eq, gte, lte, isNull, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, timeEntries, notifications, tenants } from '@/db/schema';
import { emitNotification } from '@/lib/notifications/emit';

/**
 * Returns the ISO week string "YYYY-Www" for a given date.
 */
function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  // ISO week: Thursday of the week sets the year
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/**
 * Returns [monday, friday] date strings for the previous work week.
 */
function previousWorkWeek(): { monday: string; friday: string; weekLabel: string } {
  const now = new Date();
  // Find last Monday
  const day = now.getUTCDay() || 7; // 1=Mon..7=Sun
  const lastMonday = new Date(now);
  lastMonday.setUTCDate(now.getUTCDate() - day - 6);
  const lastFriday = new Date(lastMonday);
  lastFriday.setUTCDate(lastMonday.getUTCDate() + 4);

  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

  return {
    monday: fmt(lastMonday),
    friday: fmt(lastFriday),
    weekLabel: isoWeek(lastMonday),
  };
}

export async function GET(req: NextRequest) {
  const secret = req.headers.get('x-cron-secret');
  if (!secret || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { monday, friday, weekLabel } = previousWorkWeek();

  // Fetch all active tenants
  const activeTenants = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.active, true));

  let sent = 0;
  let skipped = 0;

  for (const tenant of activeTenants) {
    // Owners + leads receive the digest
    const recipients = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.tenantId, tenant.id),
          eq(users.active, true),
          sql`${users.role} IN ('owner', 'lead')`,
        ),
      );

    for (const recipient of recipients) {
      // Idempotence: skip if already sent for this week
      const [existing] = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, recipient.id),
            eq(notifications.type, 'custom'),
            sql`${notifications.data}->>'week' = ${weekLabel}`,
          ),
        )
        .limit(1);

      if (existing) {
        skipped++;
        continue;
      }

      // Count total hours registered by the team this week
      const weekEntries = await db
        .select({ userId: timeEntries.userId, hours: timeEntries.hours })
        .from(timeEntries)
        .where(
          and(
            eq(timeEntries.tenantId, tenant.id),
            gte(timeEntries.date, monday),
            lte(timeEntries.date, friday),
            isNull(timeEntries.deletedAt),
          ),
        );

      const totalHours = weekEntries.reduce((sum, e) => sum + Number(e.hours), 0);

      // Count consultores with 0 entries this week
      const allConsultores = await db
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.tenantId, tenant.id),
            eq(users.active, true),
            eq(users.role, 'consultor'),
          ),
        );

      const usersWithEntries = new Set(weekEntries.map((e) => e.userId));
      const consultoresZero = allConsultores.filter((c) => !usersWithEntries.has(c.id)).length;

      await emitNotification({
        userId: recipient.id,
        tenantId: tenant.id,
        type: 'custom',
        title: 'Resumen semanal',
        body: `Semana ${weekLabel} (${monday} – ${friday}): ${totalHours.toFixed(1)}h registradas. ${consultoresZero > 0 ? `${consultoresZero} consultor(es) sin entradas.` : 'Todos registraron horas.'}`,
        data: { week: weekLabel, totalHours, consultoresZero, type: 'weekly_digest' },
      });

      sent++;
    }
  }

  return NextResponse.json({ sent, skipped, week: weekLabel });
}
