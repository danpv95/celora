export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { and, eq, gte, lte, isNull, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, timeEntries, notifications, tenants } from '@/db/schema';
import { emitNotification } from '@/lib/notifications/emit';

/**
 * Returns yesterday's date string YYYY-MM-DD (UTC).
 */
function yesterday(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Returns true if the given YYYY-MM-DD is a weekday (Mon–Fri) in UTC.
 */
function isWeekday(dateStr: string): boolean {
  const d = new Date(`${dateStr}T12:00:00Z`);
  const dow = d.getUTCDay(); // 0=Sun,6=Sat
  return dow >= 1 && dow <= 5;
}

export async function GET(req: NextRequest) {
  const secret = req.headers.get('x-cron-secret');
  if (!secret || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const yesterdayStr = yesterday();

  // Only send reminders for business days
  if (!isWeekday(yesterdayStr)) {
    console.log(`[missing-entries-reminder] ${yesterdayStr} is not a weekday — skipping`);
    return NextResponse.json({ sent: 0, skipped: 0, reason: 'weekend' });
  }

  const activeTenants = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.active, true));

  let sent = 0;
  let skipped = 0;

  for (const tenant of activeTenants) {
    // All active non-platform users
    const tenantUsers = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(
        and(
          eq(users.tenantId, tenant.id),
          eq(users.active, true),
          sql`${users.role} IN ('consultor', 'lead', 'owner')`,
        ),
      );

    // Get user IDs that already have entries for yesterday
    const rows = await db
      .select({ userId: timeEntries.userId })
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.tenantId, tenant.id),
          eq(timeEntries.date, yesterdayStr),
          isNull(timeEntries.deletedAt),
        ),
      );
    const usersWithEntries = new Set(rows.map((r) => r.userId));

    for (const u of tenantUsers) {
      if (usersWithEntries.has(u.id)) {
        skipped++;
        continue;
      }

      // Idempotence: skip if reminder already sent for this date
      const [existing] = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, u.id),
            eq(notifications.type, 'custom'),
            sql`${notifications.data}->>'reminder_for_date' = ${yesterdayStr}`,
          ),
        )
        .limit(1);

      if (existing) {
        skipped++;
        continue;
      }

      await emitNotification({
        userId: u.id,
        tenantId: tenant.id,
        type: 'custom',
        title: 'Recordatorio de registro',
        body: `No registraste horas el ${yesterdayStr}. Regístralas cuanto antes.`,
        data: { reminder_for_date: yesterdayStr, type: 'missing_entries_reminder' },
      });

      sent++;
    }
  }

  console.log(`[missing-entries-reminder] date=${yesterdayStr} sent=${sent} skipped=${skipped}`);
  return NextResponse.json({ sent, skipped, date: yesterdayStr });
}
