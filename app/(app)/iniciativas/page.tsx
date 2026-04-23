import { redirect } from 'next/navigation';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db/client';
import { initiatives, clients, initiativeAssignments, users, timeEntries } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { createInitiative, assignUserToInitiative, unassignUserFromInitiative } from '@/actions/initiatives';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { Layers } from 'lucide-react';

export default async function IniciativasPage({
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

  const [allInitiatives, allClients, tenantUsers] = await Promise.all([
    db
      .select({
        id: initiatives.id,
        name: initiatives.name,
        type: initiatives.type,
        externalId: initiatives.externalId,
        estimatedHours: initiatives.estimatedHours,
        active: initiatives.active,
        clientName: clients.name,
        clientId: initiatives.clientId,
      })
      .from(initiatives)
      .leftJoin(clients, eq(initiatives.clientId, clients.id))
      .where(and(eq(initiatives.tenantId, tenantId), eq(initiatives.active, true)))
      .orderBy(clients.name, initiatives.name),

    db
      .select({ id: clients.id, name: clients.name })
      .from(clients)
      .where(and(eq(clients.tenantId, tenantId), eq(clients.active, true)))
      .orderBy(clients.name),

    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(and(eq(users.tenantId, tenantId), eq(users.active, true)))
      .orderBy(users.name),
  ]);

  const initiativeIds = allInitiatives.map((i) => i.id);

  // Approved hours per support initiative for bolsa display
  const supportIds = allInitiatives.filter((i) => i.type === 'support').map((i) => i.id);
  const approvedHoursRows =
    supportIds.length > 0
      ? await db
          .select({ initiativeId: timeEntries.initiativeId, hours: timeEntries.hours })
          .from(timeEntries)
          .where(
            and(
              eq(timeEntries.tenantId, tenantId),
              eq(timeEntries.status, 'approved'),
              isNull(timeEntries.deletedAt),
            ),
          )
      : [];

  // Sum used hours per support initiative
  const usedHoursMap = new Map<string, number>();
  for (const r of approvedHoursRows) {
    if (supportIds.includes(r.initiativeId)) {
      usedHoursMap.set(r.initiativeId, (usedHoursMap.get(r.initiativeId) ?? 0) + Number(r.hours));
    }
  }

  const assignments =
    initiativeIds.length > 0
      ? await db
          .select({
            initiativeId: initiativeAssignments.initiativeId,
            userId: initiativeAssignments.userId,
            roleOnProject: initiativeAssignments.roleOnProject,
            userName: users.name,
          })
          .from(initiativeAssignments)
          .leftJoin(users, eq(initiativeAssignments.userId, users.id))
      : [];

  const assignmentsByInitiative = assignments.reduce<Record<string, typeof assignments>>(
    (acc, a) => {
      if (!acc[a.initiativeId]) acc[a.initiativeId] = [];
      acc[a.initiativeId].push(a);
      return acc;
    },
    {},
  );

  async function handleCreate(formData: FormData) {
    'use server';
    const input = {
      clientId: formData.get('clientId') as string,
      name: formData.get('name') as string,
      externalId: (formData.get('externalId') as string) || null,
      type: formData.get('type') as string,
      estimatedHours: (formData.get('estimatedHours') as string) || null,
    };
    const result = await createInitiative(input);
    if (result.error) redirect(`/iniciativas?error=${encodeURIComponent(result.error)}`);
    redirect('/iniciativas');
  }

  async function handleAssign(formData: FormData) {
    'use server';
    const input = {
      initiativeId: formData.get('initiativeId') as string,
      userId: formData.get('userId') as string,
      roleOnProject: formData.get('roleOnProject') as string,
    };
    const result = await assignUserToInitiative(input);
    if (result.error) redirect(`/iniciativas?error=${encodeURIComponent(result.error)}`);
    redirect('/iniciativas');
  }

  async function handleUnassign(formData: FormData) {
    'use server';
    const input = {
      initiativeId: formData.get('initiativeId') as string,
      userId: formData.get('userId') as string,
    };
    const result = await unassignUserFromInitiative(input);
    if (result.error) redirect(`/iniciativas?error=${encodeURIComponent(result.error)}`);
    redirect('/iniciativas');
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Iniciativas" />

      {errorMsg && (
        <p className="text-sm text-red-400 bg-red-950/40 border border-red-800 rounded px-3 py-2">{errorMsg}</p>
      )}

      {canEdit && (
        <Card>
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-base">Nueva iniciativa</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <form action={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-zinc-500">Cliente</Label>
                <select name="clientId" required className="w-full px-3 py-2 text-sm bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500">
                  <option value="">Seleccionar…</option>
                  {allClients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-zinc-500">Nombre</Label>
                <Input type="text" name="name" placeholder="Nombre iniciativa" required maxLength={300} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-zinc-500">Tipo</Label>
                <select name="type" required className="w-full px-3 py-2 text-sm bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500">
                  <option value="project">Proyecto</option>
                  <option value="support">Soporte</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-zinc-500">ID externo (opcional)</Label>
                <Input type="text" name="externalId" placeholder="EXT-001" maxLength={100} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-zinc-500">Horas estimadas (opcional)</Label>
                <Input type="number" name="estimatedHours" placeholder="100" min="0.25" step="0.25" />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full">Crear</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Iniciativas activas ({allInitiatives.length})</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {allInitiatives.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="Sin iniciativas activas"
              description={canEdit ? 'Crea la primera iniciativa usando el formulario de arriba.' : 'Aún no hay iniciativas activas.'}
            />
          ) : (
            <div className="space-y-4">
              {allInitiatives.map((ini) => {
                const iniAssignments = assignmentsByInitiative[ini.id] ?? [];
                return (
                  <div key={ini.id} className="border border-zinc-800 rounded-md p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{ini.name}</p>
                        <p className="text-xs text-zinc-500">
                          {ini.clientName} · {ini.type === 'project' ? 'Proyecto' : 'Soporte'}
                          {ini.externalId ? ` · ${ini.externalId}` : ''}
                        </p>
                      </div>
                      {/* Bolsa de horas — solo soporte */}
                      {ini.type === 'support' && (
                        <div className="shrink-0 min-w-[120px] text-right">
                          {ini.estimatedHours ? (() => {
                            const total = Number(ini.estimatedHours);
                            const used = usedHoursMap.get(ini.id) ?? 0;
                            const remaining = Math.max(0, total - used);
                            const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
                            const low = remaining < 10;
                            return (
                              <div className="space-y-1">
                                <p className={`text-xs font-medium ${low ? 'text-red-400' : 'text-zinc-300'}`}>
                                  Bolsa: {used.toFixed(1)}/{total.toFixed(0)}h
                                </p>
                                <div className="h-1.5 bg-zinc-700 rounded-full overflow-hidden w-28 ml-auto">
                                  <div
                                    className={`h-full rounded-full ${low ? 'bg-red-500' : 'bg-zinc-400'}`}
                                    style={{ width: `${pct.toFixed(1)}%` }}
                                  />
                                </div>
                                {low && <p className="text-[10px] text-red-400">⚠ &lt;10h restantes</p>}
                              </div>
                            );
                          })() : (
                            <div className="space-y-1">
                              <p className="text-xs text-zinc-500">Sin contrato</p>
                              <p className="text-xs text-zinc-400">
                                {(usedHoursMap.get(ini.id) ?? 0).toFixed(1)}h usadas
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="pl-2 space-y-1">
                      {iniAssignments.length === 0 ? (
                        <p className="text-xs text-zinc-600">Sin asignaciones.</p>
                      ) : (
                        iniAssignments.map((a) => (
                          <div key={`${a.initiativeId}-${a.userId}`} className="flex items-center gap-2 text-xs text-zinc-400">
                            <span>{a.userName ?? a.userId}</span>
                            <span className="text-zinc-600">({a.roleOnProject})</span>
                            {canEdit && (
                              <form action={handleUnassign}>
                                <input type="hidden" name="initiativeId" value={a.initiativeId} />
                                <input type="hidden" name="userId" value={a.userId} />
                                <button type="submit" className="text-red-500 hover:text-red-300 text-xs">
                                  ✕
                                </button>
                              </form>
                            )}
                          </div>
                        ))
                      )}
                      {canEdit && (
                        <form action={handleAssign} className="flex gap-2 items-center mt-1">
                          <input type="hidden" name="initiativeId" value={ini.id} />
                          <select name="userId" className="w-36 px-2 py-1 text-xs bg-zinc-800 border border-zinc-700 rounded text-zinc-100 focus:outline-none">
                            <option value="">Usuario…</option>
                            {tenantUsers.map((u) => (
                              <option key={u.id} value={u.id}>{u.name}</option>
                            ))}
                          </select>
                          <select name="roleOnProject" className="w-28 px-2 py-1 text-xs bg-zinc-800 border border-zinc-700 rounded text-zinc-100 focus:outline-none">
                            <option value="consultor">Consultor</option>
                            <option value="tech_lead">Tech Lead</option>
                            <option value="manager">Manager</option>
                          </select>
                          <Button type="submit" size="sm" className="text-xs">Asignar</Button>
                        </form>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
