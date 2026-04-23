import { redirect } from 'next/navigation';
import { and, eq, isNull, gte, lte } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  timeEntries,
  initiatives,
  clients,
  stages,
  activityTypes,
  initiativeAssignments,
} from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { getRecentInitiatives } from '@/actions/time-entries';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ExportXlsxForm } from '@/components/export/export-xlsx-form';
import { TimeEntryCreateForm, DeleteTimeEntryButton } from '@/components/time-entry/create-form';
import { EditTimeEntryDialog } from '@/components/time-entry/edit-dialog';
import { Button } from '@/components/ui/button';
import { Clock } from 'lucide-react';

export default async function HoyPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');

  const { user } = session;
  const tenantId = user.tenantId!;

  // Current month range
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const [entries, tenantInitiatives, allStages, allActivityTypes, recentResult, userAssignments] =
    await Promise.all([
      db
        .select({
          id: timeEntries.id,
          date: timeEntries.date,
          kind: timeEntries.kind,
          hours: timeEntries.hours,
          notes: timeEntries.notes,
          status: timeEntries.status,
          stageId: timeEntries.stageId,
          activityTypeId: timeEntries.activityTypeId,
          ticketId: timeEntries.ticketId,
          initiativeId: timeEntries.initiativeId,
          tenantId: timeEntries.tenantId,
          userId: timeEntries.userId,
          managerId: timeEntries.managerId,
          techLeadId: timeEntries.techLeadId,
          approvedBy: timeEntries.approvedBy,
          approvedAt: timeEntries.approvedAt,
          rejectionReason: timeEntries.rejectionReason,
          deletedAt: timeEntries.deletedAt,
          createdAt: timeEntries.createdAt,
          updatedAt: timeEntries.updatedAt,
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
            isNull(timeEntries.deletedAt),
            gte(timeEntries.date, monthStart),
            lte(timeEntries.date, monthEnd),
          ),
        )
        .orderBy(timeEntries.date),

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

      getRecentInitiatives(),

      // Fetch initiatives this user is assigned to (for combobox default filter)
      db
        .select({ initiativeId: initiativeAssignments.initiativeId })
        .from(initiativeAssignments)
        .where(eq(initiativeAssignments.userId, user.id)),
    ]);

  const totalHours = entries.reduce((sum, e) => sum + Number(e.hours), 0);
  const todayStr = now.toISOString().split('T')[0];
  const monthLabel = now.toLocaleString('es-CL', { month: 'long', year: 'numeric' });

  const recentInitiatives = recentResult.data ?? [];
  // IDs of initiatives the user is assigned to — empty means no filter (all shown)
  const assignedIds = userAssignments.map((a) => a.initiativeId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hoy — Registro de horas"
        description={`Mes actual: ${monthLabel} · Total: ${totalHours.toFixed(2)}h`}
      />

      {/* Export section */}
      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Exportar mis horas</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <p className="text-xs text-zinc-500 mb-3">Descarga tus registros en formato Excel (Envision).</p>
          <ExportXlsxForm />
        </CardContent>
      </Card>

      {/* Create form — Client Component */}
      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Registrar horas</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <TimeEntryCreateForm
            initiatives={tenantInitiatives.map((i) => ({
              id: i.id,
              name: i.name,
              type: i.type,
              externalId: i.externalId ?? null,
              clientName: i.clientName ?? null,
            }))}
            stages={allStages}
            activityTypes={allActivityTypes}
            recentInitiatives={recentInitiatives}
            todayStr={todayStr}
            assignedIds={assignedIds.length > 0 ? assignedIds : undefined}
          />
        </CardContent>
      </Card>

      {/* Entries table */}
      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Entradas del mes ({entries.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {entries.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="Sin entradas este mes"
              description="Registra tus primeras horas usando el formulario de arriba."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Cliente / Iniciativa</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Horas</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Notas</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-nowrap">{e.date}</TableCell>
                    <TableCell>
                      {e.clientName && <span className="text-zinc-500">[{e.clientName}] </span>}
                      {e.initiativeName}
                    </TableCell>
                    <TableCell className="capitalize">{e.kind === 'project' ? 'Proyecto' : 'Soporte'}</TableCell>
                    <TableCell>{Number(e.hours).toFixed(2)}h</TableCell>
                    <TableCell>
                      <StatusBadge status={e.status} />
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-zinc-500">{e.notes ?? '—'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <EditTimeEntryDialog
                          entry={{
                            id: e.id,
                            date: e.date,
                            kind: e.kind,
                            hours: e.hours,
                            notes: e.notes ?? null,
                            status: e.status,
                            stageId: e.stageId ?? null,
                            activityTypeId: e.activityTypeId ?? null,
                            ticketId: e.ticketId ?? null,
                            initiativeId: e.initiativeId,
                            tenantId: e.tenantId,
                            userId: e.userId,
                            managerId: e.managerId ?? null,
                            techLeadId: e.techLeadId ?? null,
                            approvedBy: e.approvedBy ?? null,
                            approvedAt: e.approvedAt ?? null,
                            rejectionReason: e.rejectionReason ?? null,
                            deletedAt: e.deletedAt ?? null,
                            createdAt: e.createdAt,
                            updatedAt: e.updatedAt,
                          }}
                          initiatives={tenantInitiatives.map((i) => ({
                            id: i.id,
                            name: i.name,
                            type: i.type,
                            externalId: i.externalId ?? null,
                            clientName: i.clientName ?? null,
                          }))}
                          stages={allStages}
                          activityTypes={allActivityTypes}
                          trigger={
                            <Button size="sm" variant="ghost" className="text-xs h-7 px-2">
                              Editar
                            </Button>
                          }
                        />
                        {e.status === 'pending' && (
                          <DeleteTimeEntryButton entryId={e.id} />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    pending: 'secondary',
    approved: 'default',
    rejected: 'destructive',
  };
  const labels: Record<string, string> = {
    pending: 'Pendiente',
    approved: 'Aprobado',
    rejected: 'Rechazado',
  };
  return (
    <Badge variant={variants[status] ?? 'secondary'} className="text-xs">
      {labels[status] ?? status}
    </Badge>
  );
}
