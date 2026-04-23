'use server';

import { and, eq, ne } from 'drizzle-orm';
import { db } from '@/db/client';
import { clients, type Client } from '@/db/schema';
import { requireRole } from '@/lib/auth/session';
import { emitAudit } from '@/lib/audit/log';
import { createClientSchema, updateClientSchema } from '@/lib/validations/clients';

type ActionResult<T = undefined> = Promise<{
  error?: string;
  success?: true;
  data?: T;
}>;

// ─── Create ──────────────────────────────────────────────────────────────────

export async function createClient(input: unknown): ActionResult<Client> {
  let session;
  try {
    session = await requireRole('owner', 'lead');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = createClientSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  // Unique name check per tenant (no DB unique constraint on name+tenantId)
  const [dup] = await db
    .select({ id: clients.id })
    .from(clients)
    .where(and(eq(clients.tenantId, tenantId), eq(clients.name, parsed.data.name)))
    .limit(1);

  if (dup) return { error: 'Ya existe un cliente con ese nombre en tu tenant' };

  const [client] = await db
    .insert(clients)
    .values({
      tenantId,
      name: parsed.data.name,
      code: parsed.data.code ?? null,
    })
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'create',
    entity: 'client',
    entityId: client.id,
    diff: { name: client.name, code: client.code },
  });

  return { success: true, data: client };
}

// ─── Update ──────────────────────────────────────────────────────────────────

export async function updateClient(input: unknown): ActionResult<Client> {
  let session;
  try {
    session = await requireRole('owner', 'lead');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = updateClientSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const { id, ...fields } = parsed.data;

  // Verify client belongs to tenant
  const [existing] = await db
    .select()
    .from(clients)
    .where(and(eq(clients.id, id), eq(clients.tenantId, tenantId)))
    .limit(1);

  if (!existing) return { error: 'Cliente no encontrado en tu tenant' };

  // Unique name check (exclude self)
  if (fields.name && fields.name !== existing.name) {
    const [dup] = await db
      .select({ id: clients.id })
      .from(clients)
      .where(
        and(
          eq(clients.tenantId, tenantId),
          eq(clients.name, fields.name),
          ne(clients.id, id),
        ),
      )
      .limit(1);

    if (dup) return { error: 'Ya existe un cliente con ese nombre en tu tenant' };
  }

  const [updated] = await db
    .update(clients)
    .set({ ...fields, updatedAt: new Date() })
    .where(eq(clients.id, id))
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'update',
    entity: 'client',
    entityId: id,
    diff: fields,
  });

  return { success: true, data: updated };
}

// ─── Soft Delete ─────────────────────────────────────────────────────────────

export async function deleteClient(id: string): ActionResult {
  if (!id) return { error: 'ID requerido' };

  let session;
  try {
    // Solo owner puede eliminar clientes (decisión: lead puede crear/editar, no eliminar)
    session = await requireRole('owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [existing] = await db
    .select({ id: clients.id, active: clients.active })
    .from(clients)
    .where(and(eq(clients.id, id), eq(clients.tenantId, tenantId)))
    .limit(1);

  if (!existing) return { error: 'Cliente no encontrado en tu tenant' };

  // Note: clients table has no deletedAt column — using active=false as soft delete
  // TODO: add deleted_at column to clients table for consistency with other tables
  await db
    .update(clients)
    .set({ active: false, updatedAt: new Date() })
    .where(eq(clients.id, id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'soft_delete',
    entity: 'client',
    entityId: id,
  });

  return { success: true };
}
