'use server';

import { and, eq, isNull, desc, gte } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  initiatives,
  timeEntries,
  stages,
  activityTypes,
  clients,
  users,
  type TimeEntry,
} from '@/db/schema';
import { requireRole } from '@/lib/auth/session';
import { emitAudit } from '@/lib/audit/log';
import { emitNotification } from '@/lib/notifications/emit';
import {
  createTimeEntrySchema,
  updateTimeEntrySchema,
  approveRejectTimeEntrySchema,
} from '@/lib/validations/time-entries';

type ActionResult<T = undefined> = Promise<{
  error?: string;
  success?: true;
  data?: T;
}>;

// ─── Create ──────────────────────────────────────────────────────────────────

export async function createTimeEntry(
  input: unknown,
): ActionResult<TimeEntry> {
  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = createTimeEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  // Validate initiative belongs to tenant
  const [initiative] = await db
    .select({ id: initiatives.id, tenantId: initiatives.tenantId })
    .from(initiatives)
    .where(
      and(
        eq(initiatives.id, parsed.data.initiativeId),
        eq(initiatives.tenantId, tenantId),
      ),
    )
    .limit(1);

  if (!initiative) return { error: 'Iniciativa no encontrada en tu tenant' };

  const [entry] = await db
    .insert(timeEntries)
    .values({
      tenantId,
      userId: actorId,
      date: parsed.data.date,
      kind: parsed.data.kind,
      initiativeId: parsed.data.initiativeId,
      stageId: parsed.data.stageId ?? null,
      activityTypeId: parsed.data.activityTypeId ?? null,
      ticketId: parsed.data.ticketId ?? null,
      hours: parsed.data.hours,
      notes: parsed.data.notes ?? null,
    })
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'create',
    entity: 'time_entry',
    entityId: entry.id,
    diff: { hours: entry.hours, date: entry.date, kind: entry.kind },
  });

  // Notify lead fire-and-forget
  void (async () => {
    try {
      const [entryUser] = await db
        .select({ leadId: users.leadId, name: users.name })
        .from(users)
        .where(eq(users.id, actorId))
        .limit(1);
      if (entryUser?.leadId) {
        await emitNotification({
          userId: entryUser.leadId,
          tenantId,
          type: 'custom',
          title: 'Entrada pendiente de revisión',
          body: `${entryUser.name} registró ${parsed.data.hours}h el ${parsed.data.date}.`,
          data: { timeEntryId: entry.id, consultorId: actorId },
        });
      }
    } catch {
      // swallow
    }
  })();

  return { success: true, data: entry };
}

// ─── Update ──────────────────────────────────────────────────────────────────

export async function updateTimeEntry(
  input: unknown,
): ActionResult<TimeEntry> {
  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = updateTimeEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId, role } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const { id, ...fields } = parsed.data;

  // Load existing entry, scoped to tenant
  const [existing] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, id),
        eq(timeEntries.tenantId, tenantId),
        isNull(timeEntries.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Entrada no encontrada' };

  // Only owner/lead can edit anyone's entry; consultor only their own
  if (role === 'consultor' && existing.userId !== actorId) {
    return { error: 'Solo puedes editar tus propias entradas' };
  }

  // Cannot edit approved/rejected entries
  if (existing.status !== 'pending') {
    return { error: 'Solo se pueden editar entradas pendientes' };
  }

  // If changing initiative, validate it belongs to tenant
  if (fields.initiativeId) {
    const [initiative] = await db
      .select({ id: initiatives.id })
      .from(initiatives)
      .where(
        and(
          eq(initiatives.id, fields.initiativeId),
          eq(initiatives.tenantId, tenantId),
        ),
      )
      .limit(1);
    if (!initiative) return { error: 'Iniciativa no encontrada en tu tenant' };
  }

  const [updated] = await db
    .update(timeEntries)
    .set({ ...fields, updatedAt: new Date() })
    .where(eq(timeEntries.id, id))
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'update',
    entity: 'time_entry',
    entityId: id,
    diff: fields,
  });

  return { success: true, data: updated };
}

// ─── Soft Delete ─────────────────────────────────────────────────────────────

export async function deleteTimeEntry(id: string): ActionResult {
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
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, id),
        eq(timeEntries.tenantId, tenantId),
        isNull(timeEntries.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Entrada no encontrada' };

  if (role === 'consultor' && existing.userId !== actorId) {
    return { error: 'Solo puedes eliminar tus propias entradas' };
  }

  // Defensive: only pending entries can be deleted
  if (existing.status !== 'pending') {
    return { error: 'No se puede eliminar una entrada ya revisada. Solicita reversión al líder.' };
  }

  await db
    .update(timeEntries)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(timeEntries.id, id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'soft_delete',
    entity: 'time_entry',
    entityId: id,
  });

  return { success: true };
}

// ─── Approve ─────────────────────────────────────────────────────────────────

export async function approveTimeEntry(input: unknown): ActionResult {
  let session;
  try {
    session = await requireRole('lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = approveRejectTimeEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId, role } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [existing] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, parsed.data.id),
        eq(timeEntries.tenantId, tenantId),
        isNull(timeEntries.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Entrada no encontrada' };

  // Lead scope: verify entry belongs to a consultor assigned to this lead
  if (role === 'lead') {
    const [entryOwner] = await db
      .select({ leadId: users.leadId })
      .from(users)
      .where(eq(users.id, existing.userId))
      .limit(1);
    if (!entryOwner || entryOwner.leadId !== actorId) {
      return { error: 'Esta entrada pertenece a otro equipo' };
    }
  }

  // Idempotent: already approved → no-op
  if (existing.status === 'approved') return { success: true };

  await db
    .update(timeEntries)
    .set({
      status: 'approved',
      approvedBy: actorId,
      approvedAt: new Date(),
      rejectionReason: null,
      updatedAt: new Date(),
    })
    .where(eq(timeEntries.id, parsed.data.id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'approve',
    entity: 'time_entry',
    entityId: parsed.data.id,
  });

  // Notify the entry owner
  await emitNotification({
    userId: existing.userId,
    tenantId,
    type: 'time_entry_approved',
    title: 'Tu registro de horas fue aprobado',
    body: `Entrada del ${existing.date} (${existing.hours}h) fue aprobada.`,
    data: { timeEntryId: existing.id },
  });

  return { success: true };
}

// ─── Reject ──────────────────────────────────────────────────────────────────

export async function rejectTimeEntry(input: unknown): ActionResult {
  let session;
  try {
    session = await requireRole('lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = approveRejectTimeEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId, role } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [existing] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, parsed.data.id),
        eq(timeEntries.tenantId, tenantId),
        isNull(timeEntries.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Entrada no encontrada' };

  // Lead scope: verify entry belongs to a consultor assigned to this lead
  if (role === 'lead') {
    const [entryOwner] = await db
      .select({ leadId: users.leadId })
      .from(users)
      .where(eq(users.id, existing.userId))
      .limit(1);
    if (!entryOwner || entryOwner.leadId !== actorId) {
      return { error: 'Esta entrada pertenece a otro equipo' };
    }
  }

  // Idempotent: already rejected → no-op
  if (existing.status === 'rejected') return { success: true };

  await db
    .update(timeEntries)
    .set({
      status: 'rejected',
      approvedBy: actorId,
      approvedAt: new Date(),
      rejectionReason: parsed.data.rejectionReason ?? null,
      updatedAt: new Date(),
    })
    .where(eq(timeEntries.id, parsed.data.id));

  await emitAudit({
    actorId,
    tenantId,
    action: 'reject',
    entity: 'time_entry',
    entityId: parsed.data.id,
    diff: { rejectionReason: parsed.data.rejectionReason ?? null },
  });

  // Notify the entry owner
  await emitNotification({
    userId: existing.userId,
    tenantId,
    type: 'time_entry_rejected',
    title: 'Tu registro de horas fue rechazado',
    body: parsed.data.rejectionReason
      ? `Motivo: ${parsed.data.rejectionReason}`
      : `Entrada del ${existing.date} (${existing.hours}h) fue rechazada.`,
    data: { timeEntryId: existing.id },
  });

  return { success: true };
}

// ─── Duplicate ────────────────────────────────────────────────────────────────

/**
 * Duplicates a time entry resetting status to pending and date to today (or override).
 * Used by "Copiar de ayer" and Ola 2 "Duplicar entrada".
 */
export async function duplicateTimeEntry(
  sourceId: string,
  overrides?: { date?: string },
): ActionResult<TimeEntry> {
  if (!sourceId) return { error: 'ID requerido' };

  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [source] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, sourceId),
        eq(timeEntries.tenantId, tenantId),
        isNull(timeEntries.deletedAt),
      ),
    )
    .limit(1);

  if (!source) return { error: 'Entrada origen no encontrada' };

  const today = new Date().toISOString().split('T')[0];

  const [entry] = await db
    .insert(timeEntries)
    .values({
      tenantId,
      userId: actorId,
      date: overrides?.date ?? today,
      kind: source.kind,
      initiativeId: source.initiativeId,
      stageId: source.stageId ?? null,
      activityTypeId: source.activityTypeId ?? null,
      ticketId: source.ticketId ?? null,
      hours: source.hours,
      notes: source.notes ?? null,
      status: 'pending',
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,
    })
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'duplicate',
    entity: 'time_entry',
    entityId: entry.id,
    diff: { sourceId, date: entry.date },
  });

  return { success: true, data: entry };
}

// ─── Batch Approve ────────────────────────────────────────────────────────────

export interface BatchResult {
  processed: number;
  errors: Array<{ id: string; error: string }>;
}

export async function batchApproveTimeEntries(ids: string[]): Promise<{ error?: string; success?: true; data?: BatchResult }> {
  if (!ids || ids.length === 0) return { error: 'No hay entradas seleccionadas' };

  let session;
  try {
    session = await requireRole('lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId, role } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  // If lead: get their consultores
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
        .from(timeEntries)
        .where(
          and(
            eq(timeEntries.id, id),
            eq(timeEntries.tenantId, tenantId),
            isNull(timeEntries.deletedAt),
          ),
        )
        .limit(1);

      if (!existing) { errors.push({ id, error: 'No encontrada' }); continue; }
      if (existing.status === 'approved') { processed++; continue; } // idempotent

      // Lead scope check
      if (allowedUserIds !== null && !allowedUserIds.includes(existing.userId)) {
        errors.push({ id, error: 'Fuera de tu equipo' });
        continue;
      }

      await db
        .update(timeEntries)
        .set({ status: 'approved', approvedBy: actorId, approvedAt: new Date(), rejectionReason: null, updatedAt: new Date() })
        .where(eq(timeEntries.id, id));

      await emitNotification({
        userId: existing.userId,
        tenantId,
        type: 'time_entry_approved',
        title: 'Tu registro de horas fue aprobado',
        body: `Entrada del ${existing.date} (${existing.hours}h) fue aprobada.`,
        data: { timeEntryId: existing.id },
      });

      processed++;
    } catch (err: any) {
      errors.push({ id, error: err.message ?? 'Error' });
    }
  }

  await emitAudit({ actorId, tenantId, action: 'batch_approve', entity: 'time_entry', entityId: actorId, diff: { ids, processed, errors: errors.length } });

  return { success: true, data: { processed, errors } };
}

export async function batchRejectTimeEntries(
  items: Array<{ id: string; reason: string }>,
): Promise<{ error?: string; success?: true; data?: BatchResult }> {
  if (!items || items.length === 0) return { error: 'No hay entradas seleccionadas' };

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
        .from(timeEntries)
        .where(
          and(
            eq(timeEntries.id, id),
            eq(timeEntries.tenantId, tenantId),
            isNull(timeEntries.deletedAt),
          ),
        )
        .limit(1);

      if (!existing) { errors.push({ id, error: 'No encontrada' }); continue; }
      if (existing.status === 'rejected') { processed++; continue; } // idempotent

      if (allowedUserIds !== null && !allowedUserIds.includes(existing.userId)) {
        errors.push({ id, error: 'Fuera de tu equipo' });
        continue;
      }

      await db
        .update(timeEntries)
        .set({ status: 'rejected', approvedBy: actorId, approvedAt: new Date(), rejectionReason: reason || null, updatedAt: new Date() })
        .where(eq(timeEntries.id, id));

      await emitNotification({
        userId: existing.userId,
        tenantId,
        type: 'time_entry_rejected',
        title: 'Tu registro de horas fue rechazado',
        body: reason ? `Motivo: ${reason}` : `Entrada del ${existing.date} (${existing.hours}h) fue rechazada.`,
        data: { timeEntryId: existing.id },
      });

      processed++;
    } catch (err: any) {
      errors.push({ id, error: err.message ?? 'Error' });
    }
  }

  await emitAudit({ actorId, tenantId, action: 'batch_reject', entity: 'time_entry', entityId: actorId, diff: { count: items.length, processed, errors: errors.length } });

  return { success: true, data: { processed, errors } };
}

// ─── Get yesterday entries ────────────────────────────────────────────────────

export interface YesterdayEntry {
  id: string;
  date: string;
  kind: 'project' | 'support';
  hours: string;
  notes: string | null;
  initiativeName: string | null;
  clientName: string | null;
  stageName: string | null;
  activityTypeName: string | null;
  ticketId: string | null;
}

/**
 * Returns time entries from the previous work day (skips weekends).
 * If today is Monday, returns entries from Friday.
 */
export async function getYesterdayEntries(): Promise<{
  error?: string;
  data?: YesterdayEntry[];
}> {
  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: userId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  // Previous work day — skip weekends
  const today = new Date();
  const dayOfWeek = today.getDay(); // 0=Sun,1=Mon,...,6=Sat
  let daysBack = 1;
  if (dayOfWeek === 1) daysBack = 3; // Monday → Friday
  else if (dayOfWeek === 0) daysBack = 2; // Sunday → Friday

  const prevWorkDay = new Date(today);
  prevWorkDay.setDate(today.getDate() - daysBack);
  const dateStr = prevWorkDay.toISOString().split('T')[0];

  const rows = await db
    .select({
      id: timeEntries.id,
      date: timeEntries.date,
      kind: timeEntries.kind,
      hours: timeEntries.hours,
      notes: timeEntries.notes,
      ticketId: timeEntries.ticketId,
      initiativeName: initiatives.name,
      clientName: clients.name,
      stageName: stages.name,
      activityTypeName: activityTypes.name,
    })
    .from(timeEntries)
    .leftJoin(initiatives, eq(timeEntries.initiativeId, initiatives.id))
    .leftJoin(clients, eq(initiatives.clientId, clients.id))
    .leftJoin(stages, eq(timeEntries.stageId, stages.id))
    .leftJoin(activityTypes, eq(timeEntries.activityTypeId, activityTypes.id))
    .where(
      and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.tenantId, tenantId),
        eq(timeEntries.date, dateStr),
        isNull(timeEntries.deletedAt),
      ),
    );

  return {
    data: rows.map((r) => ({
      id: r.id,
      date: r.date,
      kind: r.kind,
      hours: r.hours,
      notes: r.notes,
      ticketId: r.ticketId,
      initiativeName: r.initiativeName ?? null,
      clientName: r.clientName ?? null,
      stageName: r.stageName ?? null,
      activityTypeName: r.activityTypeName ?? null,
    })),
  };
}

// ─── Request review ──────────────────────────────────────────────────────────

export async function requestTimeEntryReview(
  entryId: string,
  reason: string,
): ActionResult {
  if (!entryId) return { error: 'ID requerido' };

  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [existing] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, entryId),
        eq(timeEntries.tenantId, tenantId),
        isNull(timeEntries.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) return { error: 'Entrada no encontrada' };
  if (existing.userId !== actorId) return { error: 'Solo puedes solicitar revisión de tus propias entradas' };
  if (existing.status === 'pending') return { error: 'La entrada ya está pendiente — no necesita revisión' };

  // Find the lead or approver to notify
  const [entryUser] = await db
    .select({ leadId: users.leadId, name: users.name })
    .from(users)
    .where(eq(users.id, actorId))
    .limit(1);

  const notifyUserId = entryUser?.leadId ?? existing.approvedBy;

  if (notifyUserId) {
    await emitNotification({
      userId: notifyUserId,
      tenantId,
      type: 'custom',
      title: 'Revisión solicitada',
      body: `${entryUser?.name ?? 'Un consultor'} solicitó revisión de entrada del ${existing.date} (${existing.hours}h). Motivo: ${reason || 'Sin motivo especificado'}.`,
      data: { timeEntryId: entryId, requestedBy: actorId, reason },
    });
  }

  await emitAudit({
    actorId,
    tenantId,
    action: 'request_review',
    entity: 'time_entry',
    entityId: entryId,
    diff: { reason, status: existing.status },
  });

  return { success: true };
}

// ─── Support contract stats ───────────────────────────────────────────────────

export interface SupportContractStats {
  /** null when estimatedHours is not set on the initiative */
  contracted: number | null;
  used: number;
  /** null when contracted is null */
  remaining: number | null;
}

export async function getSupportContractStats(
  initiativeId: string,
): Promise<{ error?: string; data?: SupportContractStats }> {
  if (!initiativeId) return { error: 'ID requerido' };

  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const [ini] = await db
    .select({ estimatedHours: initiatives.estimatedHours, type: initiatives.type })
    .from(initiatives)
    .where(and(eq(initiatives.id, initiativeId), eq(initiatives.tenantId, tenantId)))
    .limit(1);

  if (!ini) return { error: 'Iniciativa no encontrada' };

  // Sum approved hours (verified: status='approved' + deletedAt IS NULL + tenantId scoped)
  // TODO: Agregar columna `initiatives.contract_start_date` + `contract_end_date` en migración
  //       futura para filtrar por rango de contrato y mejorar precisión del cálculo.
  const rows = await db
    .select({ hours: timeEntries.hours })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.initiativeId, initiativeId),
        eq(timeEntries.tenantId, tenantId),
        eq(timeEntries.status, 'approved'),
        isNull(timeEntries.deletedAt),
      ),
    );

  const used = rows.reduce((sum, r) => sum + Number(r.hours), 0);

  if (ini.estimatedHours === null) {
    // No contract defined: return nulls so UI can show "Sin contrato definido"
    return { data: { contracted: null, used, remaining: null } };
  }

  const contracted = Number(ini.estimatedHours);
  const remaining = Math.max(0, contracted - used);

  return { data: { contracted, used, remaining } };
}

// ─── Get recent initiatives ───────────────────────────────────────────────────

export interface RecentInitiative {
  id: string;
  name: string;
  clientName: string | null;
}

/**
 * Returns up to 5 distinct initiatives used by the user in the last 30 days,
 * ordered by recency (most recent first, deduplicated).
 */
export async function getRecentInitiatives(): Promise<{
  error?: string;
  data?: RecentInitiative[];
}> {
  let session;
  try {
    session = await requireRole('consultor', 'lead', 'owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: userId } = session.user;
  if (!tenantId) return { error: 'Usuario sin tenant asignado' };

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const dateStr = thirtyDaysAgo.toISOString().split('T')[0];

  const rows = await db
    .select({
      initiativeId: timeEntries.initiativeId,
      initiativeName: initiatives.name,
      clientName: clients.name,
    })
    .from(timeEntries)
    .leftJoin(initiatives, eq(timeEntries.initiativeId, initiatives.id))
    .leftJoin(clients, eq(initiatives.clientId, clients.id))
    .where(
      and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.tenantId, tenantId),
        isNull(timeEntries.deletedAt),
        gte(timeEntries.date, dateStr),
      ),
    )
    .orderBy(desc(timeEntries.createdAt))
    .limit(100);

  const seen = new Set<string>();
  const unique: RecentInitiative[] = [];
  for (const row of rows) {
    if (!seen.has(row.initiativeId) && unique.length < 5) {
      seen.add(row.initiativeId);
      unique.push({
        id: row.initiativeId,
        name: row.initiativeName ?? 'Sin nombre',
        clientName: row.clientName ?? null,
      });
    }
  }

  return { data: unique };
}
