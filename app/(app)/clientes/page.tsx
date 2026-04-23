import { redirect } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { clients } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { createClient, updateClient } from '@/actions/clients';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { Building2 } from 'lucide-react';

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');
  if (session.role === 'consultor') redirect('/hoy');

  const { user, role } = session;
  const tenantId = user.tenantId!;
  const params = await searchParams;
  const errorMsg = params.error;
  const canEdit = role === 'owner' || role === 'lead';

  const allClients = await db
    .select()
    .from(clients)
    .where(and(eq(clients.tenantId, tenantId), eq(clients.active, true)))
    .orderBy(clients.name);

  async function handleCreate(formData: FormData) {
    'use server';
    const input = {
      name: formData.get('name') as string,
      code: (formData.get('code') as string) || null,
    };
    const result = await createClient(input);
    if (result.error) redirect(`/clientes?error=${encodeURIComponent(result.error)}`);
    redirect('/clientes');
  }

  async function handleUpdate(formData: FormData) {
    'use server';
    const input = {
      id: formData.get('id') as string,
      name: formData.get('name') as string,
      code: (formData.get('code') as string) || null,
    };
    const result = await updateClient(input);
    if (result.error) redirect(`/clientes?error=${encodeURIComponent(result.error)}`);
    redirect('/clientes');
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Clientes" />

      {errorMsg && (
        <p className="text-sm text-red-400 bg-red-950/40 border border-red-800 rounded px-3 py-2">{errorMsg}</p>
      )}

      {canEdit && (
        <Card>
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-base">Nuevo cliente</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <form action={handleCreate} className="flex flex-wrap gap-3 items-end">
              <div className="flex flex-col gap-1.5 flex-1 min-w-40">
                <Label className="text-xs text-zinc-500">Nombre</Label>
                <Input type="text" name="name" placeholder="Nombre cliente" required maxLength={200} />
              </div>
              <div className="flex flex-col gap-1.5 w-36">
                <Label className="text-xs text-zinc-500">Código (opcional)</Label>
                <Input type="text" name="code" placeholder="CLI-01" maxLength={50} />
              </div>
              <Button type="submit">Crear</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Clientes activos ({allClients.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {allClients.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Sin clientes registrados"
              description={canEdit ? 'Agrega el primer cliente usando el formulario de arriba.' : 'Aún no hay clientes registrados en el sistema.'}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Creado</TableHead>
                  {canEdit && <TableHead>Editar</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {allClients.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.name}</TableCell>
                    <TableCell className="text-zinc-500">{c.code ?? '—'}</TableCell>
                    <TableCell className="text-zinc-500 whitespace-nowrap">{c.createdAt.toISOString().split('T')[0]}</TableCell>
                    {canEdit && (
                      <TableCell>
                        <form action={handleUpdate} className="flex gap-2 items-center">
                          <input type="hidden" name="id" value={c.id} />
                          <Input
                            type="text"
                            name="name"
                            defaultValue={c.name}
                            className="w-40 h-8 text-xs"
                            maxLength={200}
                            required
                          />
                          <Input
                            type="text"
                            name="code"
                            defaultValue={c.code ?? ''}
                            className="w-24 h-8 text-xs"
                            placeholder="Código"
                            maxLength={50}
                          />
                          <Button type="submit" size="sm" className="text-xs">Guardar</Button>
                        </form>
                      </TableCell>
                    )}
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
