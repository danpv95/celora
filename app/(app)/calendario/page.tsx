import { redirect } from 'next/navigation';
import { and, eq, gte, lte, isNull } from 'drizzle-orm';
import { db } from '@/db/client';
import { timeEntries, initiatives, clients, stages, activityTypes } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { DayCell, type CalendarEntry } from '@/components/calendar/day-cell';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');

  const { user } = session;
  const tenantId = user.tenantId!;

  const sp = await searchParams;
  const now = new Date();
  const monthParam =
    sp.month ??
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [year, month] = monthParam.split('-').map(Number);

  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  // Previous / next navigation
  const prevDate = new Date(year, month - 2, 1);
  const nextDate = new Date(year, month, 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  const nextMonth = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;

  const monthLabel = new Date(year, month - 1, 1).toLocaleString('es-CL', {
    month: 'long',
    year: 'numeric',
  });

  // Fetch initiatives, stages, activityTypes for quick-create form in DayCell
  const [tenantInitiatives, allStages, allActivityTypes] = await Promise.all([
    db
      .select({
        id: initiatives.id,
        name: initiatives.name,
        type: initiatives.type,
        externalId: initiatives.externalId,
        clientName: clients.name,
      })
      .from(initiatives)
      .leftJoin(clients, eq(initiatives.clientId, clients.id))
      .where(and(eq(initiatives.tenantId, tenantId), eq(initiatives.active, true))),
    db.select().from(stages).orderBy(stages.sortOrder),
    db.select().from(activityTypes).orderBy(activityTypes.sortOrder),
  ]);

  const initiativeOptions = tenantInitiatives.map((i) => ({
    id: i.id,
    name: i.name,
    type: i.type,
    externalId: i.externalId ?? null,
    clientName: i.clientName ?? null,
  }));

  // Fetch entries for the month (scoped to current user)
  const rows = await db
    .select({
      id: timeEntries.id,
      date: timeEntries.date,
      kind: timeEntries.kind,
      hours: timeEntries.hours,
      notes: timeEntries.notes,
      status: timeEntries.status,
      initiativeName: initiatives.name,
      clientName: clients.name,
    })
    .from(timeEntries)
    .leftJoin(initiatives, eq(timeEntries.initiativeId, initiatives.id))
    .leftJoin(clients, eq(initiatives.clientId, clients.id))
    .where(
      and(
        eq(timeEntries.userId, user.id),
        eq(timeEntries.tenantId, tenantId),
        gte(timeEntries.date, monthStart),
        lte(timeEntries.date, monthEnd),
        isNull(timeEntries.deletedAt),
      ),
    )
    .orderBy(timeEntries.date);

  // Group entries by date string
  const byDate = new Map<string, CalendarEntry[]>();
  for (const r of rows) {
    const list = byDate.get(r.date) ?? [];
    list.push({
      id: r.id,
      date: r.date,
      kind: r.kind,
      hours: Number(r.hours),
      notes: r.notes,
      status: r.status,
      initiativeName: r.initiativeName ?? null,
      clientName: r.clientName ?? null,
    });
    byDate.set(r.date, list);
  }

  // Build calendar grid: 7 columns (Mon-Sun), rows of weeks
  // First day of month (0=Sun..6=Sat) → shift to Mon-based
  const firstDow = new Date(year, month - 1, 1).getDay(); // 0=Sun
  const startOffset = firstDow === 0 ? 6 : firstDow - 1; // Mon=0..Sun=6

  // Total cells: pad to fill grid
  const totalCells = Math.ceil((lastDay + startOffset) / 7) * 7;

  const cells: Array<{ day: number | null; dateStr: string | null }> = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    if (dayNum < 1 || dayNum > lastDay) {
      cells.push({ day: null, dateStr: null });
    } else {
      const ds = `${year}-${String(month).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      cells.push({ day: dayNum, dateStr: ds });
    }
  }

  const todayStr = now.toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      <PageHeader title="Calendario" description="Vista mensual de tus horas" />

      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <Button asChild variant="outline" size="sm">
          <Link href={`/calendario?month=${prevMonth}`}>
            <ChevronLeft className="h-4 w-4 mr-1" />
            Anterior
          </Link>
        </Button>

        <span className="text-sm font-semibold capitalize">{monthLabel}</span>

        <Button asChild variant="outline" size="sm">
          <Link href={`/calendario?month=${nextMonth}`}>
            Siguiente
            <ChevronRight className="h-4 w-4 ml-1" />
          </Link>
        </Button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-green-950/80 border border-green-900 inline-block" /> ≥8h</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-950/80 border border-amber-900 inline-block" /> 6-7.9h</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-950/60 border border-red-900 inline-block" /> &lt;6h día hábil</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-zinc-900/60 border border-zinc-800 inline-block" /> Fin de semana</span>
      </div>

      <Card>
        <CardContent className="px-3 pb-4 pt-4">
          {/* Day headers — desktop only */}
          <div className="hidden md:grid grid-cols-7 gap-1 mb-1">
            {DAY_LABELS.map((d) => (
              <div
                key={d}
                className="text-center text-xs text-zinc-500 font-medium py-1"
              >
                {d}
              </div>
            ))}
          </div>

          {/* Desktop calendar grid (7 columns) */}
          <div className="hidden md:grid grid-cols-7 gap-1">
            {cells.map((cell, idx) => {
              if (!cell.day || !cell.dateStr) {
                return <div key={idx} className="min-h-[90px]" />;
              }
              const cellDow = idx % 7; // 0=Mon..6=Sun
              const isWeekend = cellDow >= 5;
              const isToday = cell.dateStr === todayStr;
              const cellEntries = byDate.get(cell.dateStr) ?? [];

              return (
                <DayCell
                  key={cell.dateStr}
                  day={cell.day}
                  dateStr={cell.dateStr}
                  isWeekend={isWeekend}
                  isToday={isToday}
                  isCurrentMonth={true}
                  entries={cellEntries}
                  initiatives={initiativeOptions}
                  stages={allStages}
                  activityTypes={allActivityTypes}
                />
              );
            })}
          </div>

          {/* Mobile: vertical list — one card per real day (no empty padding cells) */}
          <div className="flex flex-col gap-2 md:hidden">
            {cells
              .filter((cell) => cell.day !== null && cell.dateStr !== null)
              .map((cell, listIdx) => {
                // Determine day-of-week from the cell's position in full cells array
                const fullIdx = cells.indexOf(cell);
                const cellDow = fullIdx % 7;
                const isWeekend = cellDow >= 5;
                const isToday = cell.dateStr === todayStr;
                const cellEntries = byDate.get(cell.dateStr!) ?? [];
                const dayLabel = new Date(cell.dateStr! + 'T12:00:00').toLocaleString('es-CL', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                });

                return (
                  <DayCell
                    key={cell.dateStr!}
                    day={cell.day!}
                    dateStr={cell.dateStr!}
                    isWeekend={isWeekend}
                    isToday={isToday}
                    isCurrentMonth={true}
                    entries={cellEntries}
                    initiatives={initiativeOptions}
                    stages={allStages}
                    activityTypes={allActivityTypes}
                    mobileLabel={dayLabel}
                  />
                );
              })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
