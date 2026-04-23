import { redirect } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { auditLogs, users, tenants } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ScrollText } from 'lucide-react';

export default async function PlatformAuditPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'platform_admin') redirect('/hoy');

  const logs = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entity: auditLogs.entity,
      entityId: auditLogs.entityId,
      diff: auditLogs.diff,
      createdAt: auditLogs.createdAt,
      actorName: users.name,
      actorEmail: users.email,
      tenantName: tenants.name,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorId, users.id))
    .leftJoin(tenants, eq(auditLogs.tenantId, tenants.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit logs"
        description="Últimas 100 acciones cross-tenant."
      />

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Registros ({logs.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {logs.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title="Sin registros de auditoría"
              description="Las acciones de usuarios aparecerán aquí en tiempo real."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Acción</TableHead>
                  <TableHead>Entidad</TableHead>
                  <TableHead>ID entidad</TableHead>
                  <TableHead>Diff</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap text-xs text-zinc-500">
                      {l.createdAt.toISOString().replace('T', ' ').slice(0, 19)}
                    </TableCell>
                    <TableCell className="text-xs text-zinc-400">{l.tenantName ?? '—'}</TableCell>
                    <TableCell className="text-xs">
                      <span>{l.actorName}</span>
                      <br />
                      <span className="text-zinc-500">{l.actorEmail}</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs bg-zinc-800 px-1.5 py-0.5 rounded">
                        {l.action}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-zinc-400">{l.entity}</TableCell>
                    <TableCell className="font-mono text-xs text-zinc-600 max-w-[8rem] truncate">
                      {l.entityId}
                    </TableCell>
                    <TableCell className="text-xs text-zinc-500 max-w-xs truncate">
                      {l.diff ? JSON.stringify(l.diff) : '—'}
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
