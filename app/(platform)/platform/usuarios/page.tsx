import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, tenants } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';

export default async function PlatformUsuariosPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'platform_admin') redirect('/hoy');

  const params = await searchParams;
  const filterTenantId = params.tenantId;

  const [allUsers, allTenants] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        active: users.active,
        area: users.area,
        canRegisterProjects: users.canRegisterProjects,
        canRegisterSupport: users.canRegisterSupport,
        createdAt: users.createdAt,
        tenantId: users.tenantId,
        tenantName: tenants.name,
      })
      .from(users)
      .leftJoin(tenants, eq(users.tenantId, tenants.id))
      .orderBy(tenants.name, users.name),

    db.select({ id: tenants.id, name: tenants.name }).from(tenants).orderBy(tenants.name),
  ]);

  const filtered = filterTenantId
    ? allUsers.filter((u) => u.tenantId === filterTenantId)
    : allUsers;

  return (
    <div className="space-y-6">
      <PageHeader title="Usuarios cross-tenant" />

      {/* Tenant filter */}
      <form method="GET" className="flex gap-3 items-end flex-wrap">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-zinc-500">Filtrar por tenant</label>
          <select
            name="tenantId"
            defaultValue={filterTenantId ?? ''}
            className="px-3 py-2 text-sm bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500"
          >
            <option value="">Todos los tenants</option>
            {allTenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" size="sm">Filtrar</Button>
        {filterTenantId && (
          <a
            href="/platform/usuarios"
            className="px-3 py-1.5 text-sm rounded border border-transparent text-zinc-400 hover:text-zinc-200 transition"
          >
            Limpiar
          </a>
        )}
      </form>

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Usuarios ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Tenant</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Área</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Proyectos</TableHead>
                <TableHead>Soporte</TableHead>
                <TableHead>Creado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>{u.name}</TableCell>
                  <TableCell className="text-zinc-500 text-xs">{u.email}</TableCell>
                  <TableCell className="text-zinc-500 text-xs">{u.tenantName ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="uppercase text-xs">{u.role}</Badge>
                  </TableCell>
                  <TableCell className="uppercase text-xs text-zinc-500">{u.area ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant={u.active ? 'default' : 'secondary'} className="text-xs">
                      {u.active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">{u.canRegisterProjects ? 'Sí' : 'No'}</TableCell>
                  <TableCell className="text-xs">{u.canRegisterSupport ? 'Sí' : 'No'}</TableCell>
                  <TableCell className="text-zinc-500 whitespace-nowrap text-xs">
                    {u.createdAt.toISOString().split('T')[0]}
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
