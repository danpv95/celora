'use server';

import { and, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  clients,
  initiatives,
  initiativeAssignments,
  users,
  type Initiative,
  type InitiativeAssignment,
} from '@/db/schema';
import { requireRole } from '@/lib/auth/session';
import { emitAudit } from '@/lib/audit/log';
import {
  createInitiativeSchema,
  updateInitiativeSchema,
  assignUserToInitiativeSchema,
  unassignUserFromInitiativeSchema,
} from '@/lib/validations/initiatives';

type ActionResult<T = undefined> = Promise<{
  error?: string;
  success?: true;
  data?: T;
}>;

// ─── Create ──────────────────────────────────────────────────────────────────

export async function createInitiative(input: unknown): ActionResult<Initiative> {
  let session;
  try {
    session = await requireRole('owner', 'lead');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = createInitiativeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  // Validate clientId belongs to tenant
  const [client] = await db
    .select({ id: clients.id })
    .from(clients)
    .where(and(eq(clients.id, parsed.data.clientId), eq(clients.tenantId, tenantId)))
    .limit(1);

  if (!client) return { error: 'Cliente no encontrado en tu tenant' };

  const [initiative] = await db
    .insert(initiatives)
    .values({
      tenantId,
      clientId: parsed.data.clientId,
      name: parsed.data.name,
      externalId: parsed.data.externalId ?? null,
      type: parsed.data.type,
      estimatedHours: parsed.data.estimatedHours ?? null,
      active: parsed.data.active ?? true,
    })
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'create',
    entity: 'initiative',
    entityId: initiative.id,
    diff: { name: initiative.name, type: initiative.type, clientId: parsed.data.clientId },
  });

  return { success: true, data: initiative };
}

// ─── Update ──────────────────────────────────────────────────────────────────

export async function updateInitiative(input: unknown): ActionResult<Initiative> {
  let session;
  try {
    session = await requireRole('owner', 'lead');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = updateInitiativeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const { id, ...fields } = parsed.data;

  // Verify initiative belongs to tenant
  const [existing] = await db
    .select()
    .from(initiatives)
    .where(and(eq(initiatives.id, id), eq(initiatives.tenantId, tenantId)))
    .limit(1);

  if (!existing) return { error: 'Iniciativa no encontrada en tu tenant' };

  // If changing clientId, validate it belongs to tenant
  if (fields.clientId) {
    const [client] = await db
      .select({ id: clients.id })
      .from(clients)
      .where(and(eq(clients.id, fields.clientId), eq(clients.tenantId, tenantId)))
      .limit(1);

    if (!client) return { error: 'Cliente no encontrado en tu tenant' };
  }

  const [updated] = await db
    .update(initiatives)
    .set({ ...fields, updatedAt: new Date() })
    .where(eq(initiatives.id, id))
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'update',
    entity: 'initiative',
    entityId: id,
    diff: fields,
  });

  return { success: true, data: updated };
}

// ─── Soft Delete ─────────────────────────────────────────────────────────────

export async function deleteInitiative(id: string): ActionResult {
  if (!id) return { error: 'ID requerido' };

  let session;
  try {
    session = await requireRole('owner', 'lead');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [existing] = await db
    .select({ id: initiatives.id, active: initiatives.active })
    .from(initiatives)
    .where(and(eq(initiatives.id, id), eq(initiatives.tenantId, tenantId)))
    .limit(1);

  if (!existing) return { error: 'Iniciativa no encontrada en tu tenant' };

  // Note: initiatives table has no deletedAt column — using active=false as soft delete
  // TODO: add deleted_at column to initiatives table for consistency
  await db
    .update(initiatives)
    .set({ active: false, updatedAt: new Date() })
    .where(eq(initiatives.id, id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'soft_delete',
    entity: 'initiative',
    entityId: id,
  });

  return { success: true };
}

// ─── Assign user to initiative ────────────────────────────────────────────────

export async function assignUserToInitiative(
  input: unknown,
): ActionResult<InitiativeAssignment> {
  let session;
  try {
    session = await requireRole('owner', 'lead');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = assignUserToInitiativeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  // Verify initiative belongs to tenant
  const [initiative] = await db
    .select({ id: initiatives.id, tenantId: initiatives.tenantId })
    .from(initiatives)
    .where(and(eq(initiatives.id, parsed.data.initiativeId), eq(initiatives.tenantId, tenantId)))
    .limit(1);

  if (!initiative) return { error: 'Iniciativa no encontrada en tu tenant' };

  // Verify target user belongs to same tenant
  const [targetUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, parsed.data.userId), eq(users.tenantId, tenantId)))
    .limit(1);

  if (!targetUser) return { error: 'Usuario no encontrado en tu tenant' };

  // Idempotent: upsert (update role if already assigned)
  const [existing] = await db
    .select({ id: initiativeAssignments.id })
    .from(initiativeAssignments)
    .where(
      and(
        eq(initiativeAssignments.initiativeId, parsed.data.initiativeId),
        eq(initiativeAssignments.userId, parsed.data.userId),
      ),
    )
    .limit(1);

  if (existing) {
    // Already assigned — no duplicate, just return success (idempotent)
    return { success: true };
  }

  const [assignment] = await db
    .insert(initiativeAssignments)
    .values({
      initiativeId: parsed.data.initiativeId,
      userId: parsed.data.userId,
      roleOnProject: parsed.data.roleOnProject,
    })
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'assign_user',
    entity: 'initiative',
    entityId: parsed.data.initiativeId,
    diff: { userId: parsed.data.userId, roleOnProject: parsed.data.roleOnProject },
  });

  return { success: true, data: assignment };
}

// ─── Unassign user from initiative ───────────────────────────────────────────

export async function unassignUserFromInitiative(input: unknown): ActionResult {
  let session;
  try {
    session = await requireRole('owner', 'lead');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = unassignUserFromInitiativeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  // Verify initiative belongs to tenant
  const [initiative] = await db
    .select({ id: initiatives.id })
    .from(initiatives)
    .where(and(eq(initiatives.id, parsed.data.initiativeId), eq(initiatives.tenantId, tenantId)))
    .limit(1);

  if (!initiative) return { error: 'Iniciativa no encontrada en tu tenant' };

  const [existing] = await db
    .select({ id: initiativeAssignments.id })
    .from(initiativeAssignments)
    .where(
      and(
        eq(initiativeAssignments.initiativeId, parsed.data.initiativeId),
        eq(initiativeAssignments.userId, parsed.data.userId),
      ),
    )
    .limit(1);

  // Idempotent: not assigned → no-op
  if (!existing) return { success: true };

  await db
    .delete(initiativeAssignments)
    .where(eq(initiativeAssignments.id, existing.id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'unassign_user',
    entity: 'initiative',
    entityId: parsed.data.initiativeId,
    diff: { userId: parsed.data.userId },
  });

  return { success: true };
}
