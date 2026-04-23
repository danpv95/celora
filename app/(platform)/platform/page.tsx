import { redirect } from 'next/navigation';
import { eq, count } from 'drizzle-orm';
import { db } from '@/db/client';
import { tenants, users, initiatives } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/ui/page-header';

export default async function PlatformHomePage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'platform_admin') redirect('/hoy');

  const allTenants = await db.select().from(tenants).orderBy(tenants.name);

  const userCounts = await db
    .select({ tenantId: users.tenantId, count: count() })
    .from(users)
    .groupBy(users.tenantId);

  const initiativeCounts = await db
    .select({ tenantId: initiatives.tenantId, count: count() })
    .from(initiatives)
    .groupBy(initiatives.tenantId);

  const userCountMap = Object.fromEntries(
    userCounts.map((r) => [r.tenantId ?? '', r.count]),
  );
  const initiativeCountMap = Object.fromEntries(
    initiativeCounts.map((r) => [r.tenantId, r.count]),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform — Control Tower"
        description="Vista global de tenants."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Tenants" value={allTenants.length} />
        <StatCard
          label="Usuarios totales"
          value={Object.values(userCountMap).reduce((a, b) => a + b, 0)}
        />
        <StatCard
          label="Iniciativas totales"
          value={Object.values(initiativeCountMap).reduce((a, b) => a + b, 0)}
        />
      </div>

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Tenants ({allTenants.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Usuarios</TableHead>
                <TableHead>Iniciativas</TableHead>
                <TableHead>Creado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allTenants.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell className="font-mono text-xs text-zinc-500">{t.slug}</TableCell>
                  <TableCell>
                    <Badge variant={t.active ? 'default' : 'secondary'} className="text-xs">
                      {t.active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </TableCell>
                  <TableCell>{userCountMap[t.id] ?? 0}</TableCell>
                  <TableCell>{initiativeCountMap[t.id] ?? 0}</TableCell>
                  <TableCell className="text-zinc-500 whitespace-nowrap text-xs">
                    {t.createdAt.toISOString().split('T')[0]}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <p className="text-xs text-zinc-500 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-semibold mt-1">{value}</p>
    </div>
  );
}
