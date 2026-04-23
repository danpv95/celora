'use server';

import { and, eq, isNull, lte, gte, ne } from 'drizzle-orm';
import { db } from '@/db/client';
import { novelties, users, type Novelty } from '@/db/schema';
import { requireRole } from '@/lib/auth/session';
import { emitAudit } from '@/lib/audit/log';
import { emitNotification } from '@/lib/notifications/emit';
import {
  createNoveltySchema,
  updateNoveltySchema,
  approveRejectNoveltySchema,
} from '@/lib/validations/novelties';

export interface BatchResult {
  processed: number;
  errors: Array<{ id: string; error: string }>;
}

type ActionResult<T = undefined> = Promise<{
  error?: string;
  success?: true;
  data?: T;
}>;

// ─── Create ──────────────────────────────────────────────────────────────────

export async function createNovelty(input: unknown): ActionResult<Novelty> {
  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = createNoveltySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  // Check overlap: no other active novelty for this user overlaps [startDate, endDate]
  // Overlap condition: existing.startDate <= newEndDate AND existing.endDate >= newStartDate
  const overlapping = await db
    .select({ id: novelties.id })
    .from(novelties)
    .where(
      and(
        eq(novelties.userId, actorId),
        eq(novelties.tenantId, tenantId),
        isNull(novelties.deletedAt),
        lte(novelties.startDate, parsed.data.endDate),
        gte(novelties.endDate, parsed.data.startDate),
      ),
    )
    .limit(1);

  if (overlapping.length > 0) {
    return { error: 'Ya existe una novedad que se superpone con el período solicitado' };
  }

  const [novelty] = await db
    .insert(novelties)
    .values({
      tenantId,
      userId: actorId,
      type: parsed.data.type,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      notes: parsed.data.notes ?? null,
    })
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'create',
    entity: 'novelty',
    entityId: novelty.id,
    diff: { type: novelty.type, startDate: novelty.startDate, endDate: novelty.endDate },
  });

  return { success: true, data: novelty };
}

// ─── Update ──────────────────────────────────────────────────────────────────

export async function updateNovelty(input: unknown): ActionResult<Novelty> {
  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = updateNoveltySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId, role } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const { id, ...fields } = parsed.data;

  const [existing] = await db
    .select()
    .from(novelties)
    .where(
      and(
        eq(novelties.id, id),
        eq(novelties.tenantId, tenantId),
        isNull(novelties.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Novedad no encontrada' };

  if (role === 'consultor' && existing.userId !== actorId) {
    return { error: 'Solo puedes editar tus propias novedades' };
  }

  if (existing.status !== 'pending') {
    return { error: 'Solo se pueden editar novedades pendientes' };
  }

  // Check overlap excluding current entry
  const effectiveStart = fields.startDate ?? existing.startDate;
  const effectiveEnd = fields.endDate ?? existing.endDate;

  if (fields.startDate || fields.endDate) {
    const overlapping = await db
      .select({ id: novelties.id })
      .from(novelties)
      .where(
        and(
          eq(novelties.userId, existing.userId),
          eq(novelties.tenantId, tenantId),
          isNull(novelties.deletedAt),
          ne(novelties.id, id),
          lte(novelties.startDate, effectiveEnd),
          gte(novelties.endDate, effectiveStart),
        ),
      )
      .limit(1);

    if (overlapping.length > 0) {
      return { error: 'Ya existe una novedad que se superpone con el período solicitado' };
    }
  }

  const [updated] = await db
    .update(novelties)
    .set({ ...fields, updatedAt: new Date() })
    .where(eq(novelties.id, id))
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'update',
    entity: 'novelty',
    entityId: id,
    diff: fields,
  });

  return { success: true, data: updated };
}

// ─── Soft Delete ─────────────────────────────────────────────────────────────

export async function deleteNovelty(id: string): ActionResult {
  if (!id) return { error: 'ID requerido' };

  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId, role } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [existing] = await db
    .select()
    .from(novelties)
    .where(
      and(
        eq(novelties.id, id),
        eq(novelties.tenantId, tenantId),
        isNull(novelties.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Novedad no encontrada' };

  if (role === 'consultor' && existing.userId !== actorId) {
    return { error: 'Solo puedes eliminar tus propias novedades' };
  }

  if (existing.status !== 'pending') {
    return { error: 'Solo se pueden eliminar novedades pendientes' };
  }

  await db
    .update(novelties)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(novelties.id, id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'soft_delete',
    entity: 'novelty',
    entityId: id,
  });

  return { success: true };
}

// ─── Approve ─────────────────────────────────────────────────────────────────

export async function approveNovelty(input: unknown): ActionResult {
  let session;
  try {
    // TODO: lead scope check — currently lead can approve any novelty in the tenant.
    // Future: lead should only approve entries from users in their team.
    session = await requireRole('lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = approveRejectNoveltySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [existing] = await db
    .select()
    .from(novelties)
    .where(
      and(
        eq(novelties.id, parsed.data.id),
        eq(novelties.tenantId, tenantId),
        isNull(novelties.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Novedad no encontrada' };

  // Idempotent: already approved → no-op
  if (existing.status === 'approved') return { success: true };

  await db
    .update(novelties)
    .set({
      status: 'approved',
      approvedBy: actorId,
      approvedAt: new Date(),
      rejectionReason: null,
      updatedAt: new Date(),
    })
    .where(eq(novelties.id, parsed.data.id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'approve',
    entity: 'novelty',
    entityId: parsed.data.id,
  });

  await emitNotification({
    userId: existing.userId,
    tenantId,
    type: 'novelty_approved',
    title: 'Tu novedad fue aprobada',
    body: `Novedad ${existing.type} del ${existing.startDate} al ${existing.endDate} fue aprobada.`,
    data: { noveltyId: existing.id },
  });

  return { success: true };
}

// ─── Reject ──────────────────────────────────────────────────────────────────

export async function rejectNovelty(input: unknown): ActionResult {
  let session;
  try {
    // TODO: lead scope check — see approveNovelty note above.
    session = await requireRole('lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = approveRejectNoveltySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [existing] = await db
    .select()
    .from(novelties)
    .where(
      and(
        eq(novelties.id, parsed.data.id),
        eq(novelties.tenantId, tenantId),
        isNull(novelties.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Novedad no encontrada' };

  // Idempotent: already rejected → no-op
  if (existing.status === 'rejected') return { success: true };

  await db
    .update(novelties)
    .set({
      status: 'rejected',
      approvedBy: actorId,
      approvedAt: new Date(),
      rejectionReason: parsed.data.rejectionReason ?? null,
      updatedAt: new Date(),
    })
    .where(eq(novelties.id, parsed.data.id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'reject',
    entity: 'novelty',
    entityId: parsed.data.id,
    diff: { rejectionReason: parsed.data.rejectionReason ?? null },
  });

  await emitNotification({
    userId: existing.userId,
    tenantId,
    type: 'novelty_rejected',
    title: 'Tu novedad fue rechazada',
    body: parsed.data.rejectionReason
      ? `Motivo: ${parsed.data.rejectionReason}`
      : `Novedad ${existing.type} del ${existing.startDate} al ${existing.endDate} fue rechazada.`,
    data: { noveltyId: existing.id },
  });

  return { success: true };
}

// ─── Batch Approve ────────────────────────────────────────────────────────────

export async function batchApproveNovelties(ids: string[]): Promise<{ error?: string; success?: true; data?: BatchResult }> {
  if (!ids || ids.length === 0) return { error: 'No hay novedades seleccionadas' };

  let session;
  try {
    session = await requireRole('lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId, role } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  let allowedUserIds: string[] | null = null;
  if (role === 'lead') {
    const consultores = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.leadId, actorId), eq(users.tenantId, tenantId)));
    allowedUserIds = consultores.map((c) => c.id);
  }

  const errors: Array<{ id: string; error: string }> = [];
  let processed = 0;

  for (const id of ids) {
    try {
      const [existing] = await db
        .select()
        .from(novelties)
        .where(and(eq(novelties.id, id), eq(novelties.tenantId, tenantId), isNull(novelties.deletedAt)))
        .limit(1);

      if (!existing) { errors.push({ id, error: 'No encontrada' }); continue; }
      if (existing.status === 'approved') { processed++; continue; }

      if (allowedUserIds !== null && !allowedUserIds.includes(existing.userId)) {
        errors.push({ id, error: 'Fuera de tu equipo' });
        continue;
      }

      await db
        .update(novelties)
        .set({ status: 'approved', approvedBy: actorId, approvedAt: new Date(), rejectionReason: null, updatedAt: new Date() })
        .where(eq(novelties.id, id));

      await emitNotification({
        userId: existing.userId,
        tenantId,
        type: 'novelty_approved',
        title: 'Tu novedad fue aprobada',
        body: `Novedad ${existing.type} del ${existing.startDate} al ${existing.endDate} fue aprobada.`,
        data: { noveltyId: existing.id },
      });

      processed++;
    } catch (err: any) {
      errors.push({ id, error: err.message ?? 'Error' });
    }
  }

  await emitAudit({ actorId, tenantId, action: 'batch_approve', entity: 'novelty', entityId: actorId, diff: { ids, processed, errors: errors.length } });

  return { success: true, data: { processed, errors } };
}

export async function batchRejectNovelties(
  items: Array<{ id: string; reason: string }>,
): Promise<{ error?: string; success?: true; data?: BatchResult }> {
  if (!items || items.length === 0) return { error: 'No hay novedades seleccionadas' };

  let session;
  try {
    session = await requireRole('lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId, role } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  let allowedUserIds: string[] | null = null;
  if (role === 'lead') {
    const consultores = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.leadId, actorId), eq(users.tenantId, tenantId)));
    allowedUserIds = consultores.map((c) => c.id);
  }

  const errors: Array<{ id: string; error: string }> = [];
  let processed = 0;

  for (const { id, reason } of items) {
    try {
      const [existing] = await db
        .select()
        .from(novelties)
        .where(and(eq(novelties.id, id), eq(novelties.tenantId, tenantId), isNull(novelties.deletedAt)))
        .limit(1);

      if (!existing) { errors.push({ id, error: 'No encontrada' }); continue; }
      if (existing.status === 'rejected') { processed++; continue; }

      if (allowedUserIds !== null && !allowedUserIds.includes(existing.userId)) {
        errors.push({ id, error: 'Fuera de tu equipo' });
        continue;
      }

      await db
        .update(novelties)
        .set({ status: 'rejected', approvedBy: actorId, approvedAt: new Date(), rejectionReason: reason || null, updatedAt: new Date() })
        .where(eq(novelties.id, id));

      await emitNotification({
        userId: existing.userId,
        tenantId,
        type: 'novelty_rejected',
        title: 'Tu novedad fue rechazada',
        body: reason ? `Motivo: ${reason}` : `Novedad ${existing.type} del ${existing.startDate} al ${existing.endDate} fue rechazada.`,
        data: { noveltyId: existing.id },
      });

      processed++;
    } catch (err: any) {
      errors.push({ id, error: err.message ?? 'Error' });
    }
  }

  await emitAudit({ actorId, tenantId, action: 'batch_reject', entity: 'novelty', entityId: actorId, diff: { count: items.length, processed, errors: errors.length } });

  return { success: true, data: { processed, errors } };
}

