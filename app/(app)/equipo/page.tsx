import { redirect } from 'next/navigation';
import { and, eq, or } from 'drizzle-orm';
import { db } from '@/db/client';
import { users } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { InviteUserForm } from '@/components/auth/invite-form';
import { UpdateUserForm } from '@/components/users/update-user-form';
import { DeactivateUserButton } from '@/components/users/deactivate-user-button';
import { GitBranch, Users, Upload } from 'lucide-react';
import Link from 'next/link';

export default async function EquipoPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');
  if (session.role !== 'owner') redirect('/hoy');

  const { user } = session;
  const tenantId = user.tenantId!;

  const tenantUsers = await db
    .select()
    .from(users)
    .where(eq(users.tenantId, tenantId))
    .orderBy(users.name);

  // Leads available for assignment (role = lead or owner)
  const leads = tenantUsers.filter((u) => u.role === 'lead' || u.role === 'owner');

  const otherUsers = tenantUsers.filter((u) => u.id !== user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Equipo"
        description="Gestión de usuarios del tenant"
      />

      {/* Action links */}
      <div className="flex justify-end gap-2">
        <Button asChild variant="outline" size="sm" className="gap-2">
          <Link href="/equipo/import">
            <Upload className="h-4 w-4" />
            Importar CSV
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="gap-2">
          <Link href="/equipo/arbol">
            <GitBranch className="h-4 w-4" />
            Ver árbol jerárquico
          </Link>
        </Button>
      </div>

      {/* Invite form */}
      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Invitar usuario</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <InviteUserForm />
        </CardContent>
      </Card>

      {/* Team table */}
      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Usuarios ({tenantUsers.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {otherUsers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Solo tú en el equipo"
              description="Invita colaboradores usando el formulario de arriba."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Lead</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {otherUsers.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>{u.name}</TableCell>
                    <TableCell className="text-zinc-500 text-xs">{u.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase text-xs">{u.role}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-zinc-400">
                      {leads.find((l) => l.id === u.leadId)?.name ?? '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.active ? 'default' : 'secondary'} className="text-xs">
                        {u.active ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {u.id !== user.id && (
                        <div className="flex flex-col gap-1.5">
                          <UpdateUserForm user={u} leads={leads} />
                          {u.active && (
                            <DeactivateUserButton userId={u.id} userName={u.name} />
                          )}
                        </div>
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
