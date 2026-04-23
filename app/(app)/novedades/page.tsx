import { redirect } from 'next/navigation';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db/client';
import { novelties } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { NoveltyCreateForm, DeleteNoveltyButton } from '@/components/novelty/create-form';
import { CalendarOff } from 'lucide-react';

const NOVELTY_LABELS: Record<string, string> = {
  vacation: 'Vacaciones',
  sick_leave: 'Licencia médica',
  permit: 'Permiso',
  holiday: 'Festivo',
  training: 'Capacitación',
};

export default async function NovedadesPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');

  const { user } = session;
  const tenantId = user.tenantId!;

  const userNovelties = await db
    .select()
    .from(novelties)
    .where(
      and(
        eq(novelties.userId, user.id),
        eq(novelties.tenantId, tenantId),
        isNull(novelties.deletedAt),
      ),
    )
    .orderBy(novelties.startDate);

  return (
    <div className="space-y-6">
      <PageHeader title="Novedades" />

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Registrar novedad</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <NoveltyCreateForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Mis novedades ({userNovelties.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {userNovelties.length === 0 ? (
            <EmptyState
              icon={CalendarOff}
              title="Sin novedades registradas"
              description="Tus vacaciones, permisos y licencias aparecerán aquí."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Desde</TableHead>
                  <TableHead>Hasta</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Notas</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {userNovelties.map((n) => (
                  <TableRow key={n.id}>
                    <TableCell>{NOVELTY_LABELS[n.type] ?? n.type}</TableCell>
                    <TableCell className="whitespace-nowrap">{n.startDate}</TableCell>
                    <TableCell className="whitespace-nowrap">{n.endDate}</TableCell>
                    <TableCell>
                      <StatusBadge status={n.status} />
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-zinc-500">{n.notes ?? '—'}</TableCell>
                    <TableCell>
                      {n.status === 'pending' && (
                        <DeleteNoveltyButton noveltyId={n.id} />
                      )}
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
