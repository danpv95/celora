import { redirect } from 'next/navigation';
import { and, eq, isNull, inArray } from 'drizzle-orm';
import { db } from '@/db/client';
import { timeEntries, novelties, initiatives, clients, users } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ExportXlsxForm } from '@/components/export/export-xlsx-form';
import { ApprovalsClient } from '@/components/approvals/approvals-client';

export default async function AprobacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');
  if (session.role === 'consultor') redirect('/hoy');

  const { user } = session;
  const tenantId = user.tenantId!;
  const params = await searchParams;
  const tab = params.tab ?? 'horas';

  const isLead = session.role === 'lead';

  // Lead: only see entries from consultores assigned to them
  let consultoreIds: string[] | null = null;
  if (isLead) {
    const myConsultores = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.tenantId, tenantId),
          eq(users.leadId, user.id),
        ),
      );
    consultoreIds = myConsultores.map((c) => c.id);
  }

  // Build time entries where clause
  const entryWhere = isLead
    ? consultoreIds && consultoreIds.length > 0
      ? and(
          eq(timeEntries.tenantId, tenantId),
          eq(timeEntries.status, 'pending'),
          isNull(timeEntries.deletedAt),
          inArray(timeEntries.userId, consultoreIds),
        )
      : and(
          eq(timeEntries.tenantId, tenantId),
          eq(timeEntries.status, 'pending'),
          isNull(timeEntries.deletedAt),
          // No consultores assigned → return nothing by forcing false condition
          // using userId = userId (always true but we'll handle empty array below)
        )
    : and(
        eq(timeEntries.tenantId, tenantId),
        eq(timeEntries.status, 'pending'),
        isNull(timeEntries.deletedAt),
      );

  // Build novelties where clause
  const noveltyWhere = isLead
    ? consultoreIds && consultoreIds.length > 0
      ? and(
          eq(novelties.tenantId, tenantId),
          eq(novelties.status, 'pending'),
          isNull(novelties.deletedAt),
          inArray(novelties.userId, consultoreIds),
        )
      : and(
          eq(novelties.tenantId, tenantId),
          eq(novelties.status, 'pending'),
          isNull(novelties.deletedAt),
        )
    : and(
        eq(novelties.tenantId, tenantId),
        eq(novelties.status, 'pending'),
        isNull(novelties.deletedAt),
      );

  // Lead with no consultores → return empty results
  const hasConsultores = !isLead || (consultoreIds !== null && consultoreIds.length > 0);

  const [pendingEntries, pendingNovelties, consultores] = await Promise.all([
    hasConsultores
      ? db
          .select({
            id: timeEntries.id,
            date: timeEntries.date,
            kind: timeEntries.kind,
            hours: timeEntries.hours,
            notes: timeEntries.notes,
            userName: users.name,
            initiativeName: initiatives.name,
            clientName: clients.name,
          })
          .from(timeEntries)
          .leftJoin(users, eq(timeEntries.userId, users.id))
          .leftJoin(initiatives, eq(timeEntries.initiativeId, initiatives.id))
          .leftJoin(clients, eq(initiatives.clientId, clients.id))
          .where(entryWhere)
          .orderBy(timeEntries.date)
      : Promise.resolve([]),

    hasConsultores
      ? db
          .select({
            id: novelties.id,
            type: novelties.type,
            startDate: novelties.startDate,
            endDate: novelties.endDate,
            notes: novelties.notes,
            userName: users.name,
          })
          .from(novelties)
          .leftJoin(users, eq(novelties.userId, users.id))
          .where(noveltyWhere)
          .orderBy(novelties.startDate)
      : Promise.resolve([]),

    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(
        and(
          eq(users.tenantId, tenantId),
          eq(users.role, 'consultor'),
          eq(users.active, true),
        ),
      )
      .orderBy(users.name),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Aprobaciones" />

      {/* Export equipo — only for owner */}
      {!isLead && (
        <Card>
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-base">Exportar equipo</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xs text-zinc-500 mb-3">
              Descarga registros en formato Excel (Envision). Selecciona consultor o deja en blanco para exportar todo el equipo.
            </p>
            <ExportXlsxForm consultores={consultores} />
          </CardContent>
        </Card>
      )}

      <ApprovalsClient
        tab={tab}
        pendingEntries={pendingEntries.map((e) => ({
          ...e,
          hours: String(e.hours),
          userName: e.userName ?? null,
          initiativeName: e.initiativeName ?? null,
          clientName: e.clientName ?? null,
        }))}
        pendingNovelties={pendingNovelties.map((n) => ({
          ...n,
          userName: n.userName ?? null,
        }))}
      />
    </div>
  );
}
