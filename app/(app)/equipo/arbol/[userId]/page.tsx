import { redirect, notFound } from 'next/navigation';
import { and, eq, gte, lte, isNull, desc } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, timeEntries, initiatives, clients } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ArrowLeft, Clock } from 'lucide-react';
import Link from 'next/link';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  approved: 'Aprobado',
  rejected: 'Rechazado',
};

const STATUS_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive'> = {
  pending: 'secondary',
  approved: 'default',
  rejected: 'destructive',
};

export default async function UserDrillPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');
  if (session.role === 'lead') redirect('/equipo');
  if (session.role === 'consultor') redirect('/hoy');

  const { user: sessionUser } = session;
  const tenantId = sessionUser.tenantId!;

  const { userId } = await params;
  const sp = await searchParams;

  // Default to current month
  const now = new Date();
  const monthParam = sp.month ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [year, month] = monthParam.split('-').map(Number);

  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  // Prev / next month nav
  const prevDate = new Date(year, month - 2, 1);
  const nextDate = new Date(year, month, 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  const nextMonth = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;

  const [targetUser, entries] = await Promise.all([
    db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
      .limit(1),

    db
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
          eq(timeEntries.userId, userId),
          eq(timeEntries.tenantId, tenantId),
          gte(timeEntries.date, monthStart),
          lte(timeEntries.date, monthEnd),
          isNull(timeEntries.deletedAt),
        ),
      )
      .orderBy(desc(timeEntries.date)),
  ]);

  if (targetUser.length === 0) notFound();

  const u = targetUser[0];
  const totalHours = entries.reduce((sum, e) => sum + Number(e.hours), 0);
  const monthLabel = new Date(year, month - 1, 1).toLocaleString('es-CL', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6">
      <PageHeader
        title={u.name}
        description={`Historial mensual · ${u.email}`}
      />

      <div className="flex items-center gap-2">
        <Button asChild variant="outline" size="sm" className="gap-1">
          <Link href="/equipo/arbol">
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al árbol
          </Link>
        </Button>
      </div>

      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <Button asChild variant="outline" size="sm">
          <Link href={`/equipo/arbol/${userId}?month=${prevMonth}`}>← Anterior</Link>
        </Button>
        <span className="text-sm font-medium capitalize">{monthLabel}</span>
        <Button asChild variant="outline" size="sm">
          <Link href={`/equipo/arbol/${userId}?month=${nextMonth}`}>Siguiente →</Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">
            Registros del mes ({entries.length}) · {totalHours.toFixed(2)}h total
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {entries.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="Sin entradas este mes"
              description="El usuario no ha registrado horas en este período."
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
                    <TableCell>{e.kind === 'project' ? 'Proyecto' : 'Soporte'}</TableCell>
                    <TableCell>{Number(e.hours).toFixed(2)}h</TableCell>
                    <TableCell>
                      <Badge
                        variant={STATUS_VARIANTS[e.status] ?? 'secondary'}
                        className="text-xs"
                      >
                        {STATUS_LABELS[e.status] ?? e.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-zinc-500">{e.notes ?? '—'}</TableCell>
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
