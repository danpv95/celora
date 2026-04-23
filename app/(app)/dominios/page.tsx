import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { allowedEmailDomains } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { addAllowedDomain, removeAllowedDomain } from '@/actions/domains';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { Globe } from 'lucide-react';

export default async function DominiosPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');
  if (session.role !== 'owner') redirect('/hoy');

  const { user } = session;
  const tenantId = user.tenantId!;
  const params = await searchParams;
  const errorMsg = params.error;

  const domains = await db
    .select()
    .from(allowedEmailDomains)
    .where(eq(allowedEmailDomains.tenantId, tenantId))
    .orderBy(allowedEmailDomains.domain);

  async function handleAdd(formData: FormData) {
    'use server';
    const input = { domain: formData.get('domain') as string };
    const result = await addAllowedDomain(input);
    if (result.error) redirect(`/dominios?error=${encodeURIComponent(result.error)}`);
    redirect('/dominios');
  }

  async function handleRemove(formData: FormData) {
    'use server';
    const input = { domainId: formData.get('domainId') as string };
    const result = await removeAllowedDomain(input);
    if (result.error) redirect(`/dominios?error=${encodeURIComponent(result.error)}`);
    redirect('/dominios');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dominios autorizados"
        description="Solo emails con estos dominios pueden registrarse en Celora."
      />

      {errorMsg && (
        <p className="text-sm text-red-400 bg-red-950/40 border border-red-800 rounded px-3 py-2">
          {errorMsg}
        </p>
      )}

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Agregar dominio</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <form action={handleAdd} className="flex gap-3 items-end">
            <div className="flex flex-col gap-1.5 flex-1 max-w-xs">
              <Label className="text-xs text-zinc-500">Dominio (ej: empresa.com)</Label>
              <Input type="text" name="domain" placeholder="empresa.com" required maxLength={253} />
            </div>
            <Button type="submit">Agregar</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Dominios registrados ({domains.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {domains.length === 0 ? (
            <EmptyState
              icon={Globe}
              title="Sin dominios configurados"
              description="Agrega el dominio de email de tu empresa para permitir el registro de usuarios."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dominio</TableHead>
                  <TableHead>Agregado</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {domains.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-mono text-sm">@{d.domain}</TableCell>
                    <TableCell className="text-zinc-500 whitespace-nowrap">
                      {d.createdAt.toISOString().split('T')[0]}
                    </TableCell>
                    <TableCell>
                      <form action={handleRemove}>
                        <input type="hidden" name="domainId" value={d.id} />
                        <Button type="submit" variant="destructive" size="sm" className="text-xs">
                          Eliminar
                        </Button>
                      </form>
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
