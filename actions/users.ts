'use server';

import { and, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, allowedEmailDomains, type User } from '@/db/schema';
import { requireRole } from '@/lib/auth/session';
import { emitAudit } from '@/lib/audit/log';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { inviteUserSchema } from '@/lib/validations/auth';
import {
  updateSelfSchema,
  adminUpdateUserSchema,
  deactivateUserSchema,
} from '@/lib/validations/users';

// ─── Bulk import types ────────────────────────────────────────────────────────

export interface ImportRow {
  email: string;
  name: string;
  role: string;
  area?: string | null;
  canRegisterProjects?: boolean;
  canRegisterSupport?: boolean;
  leadEmail?: string | null;
}

export interface BulkImportResult {
  processed: number;
  created: string[];
  errors: Array<{ row: number; email: string; message: string }>;
}

// ─── Bulk import (owner only) ─────────────────────────────────────────────────

export async function bulkImportUsers(
  rows: ImportRow[],
): Promise<{ error?: string; success?: true; data?: BulkImportResult }> {
  let session;
  try {
    session = await requireRole('owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Owner sin tenant asignado' };

  if (!rows || rows.length === 0) return { error: 'No hay filas para importar' };

  // Fetch allowed domains for this tenant
  const domainRows = await db
    .select({ domain: allowedEmailDomains.domain })
    .from(allowedEmailDomains)
    .where(eq(allowedEmailDomains.tenantId, tenantId));
  const allowedDomains = new Set(domainRows.map((d) => d.domain));

  // Fetch existing emails in tenant
  const existingUsers = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.tenantId, tenantId));
  const existingEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));

  // Build email → userId map for leadEmail resolution
  const tenantUsersList = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.tenantId, tenantId));
  const emailToId = new Map(tenantUsersList.map((u) => [u.email.toLowerCase(), u.id]));

  const admin = getSupabaseAdmin();
  const result: BulkImportResult = { processed: 0, created: [], errors: [] };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 1;

    // Validate with inviteUserSchema shape
    const parsed = inviteUserSchema.safeParse({
      email: row.email?.trim() ?? '',
      name: row.name?.trim() ?? '',
      role: row.role?.trim().toLowerCase() ?? '',
      canProjects: row.canRegisterProjects !== false,
      canSupport: row.canRegisterSupport === true,
    });

    if (!parsed.success) {
      result.errors.push({ row: rowNum, email: row.email ?? '', message: parsed.error.issues[0].message });
      continue;
    }

    const email = parsed.data.email.toLowerCase();

    // Check domain
    const domain = email.split('@')[1];
    if (!allowedDomains.has(domain)) {
      result.errors.push({ row: rowNum, email, message: `Dominio @${domain} no permitido` });
      continue;
    }

    // Check existing
    if (existingEmails.has(email)) {
      result.errors.push({ row: rowNum, email, message: 'Email ya existe en el tenant' });
      continue;
    }

    // Resolve leadId
    let leadId: string | null = null;
    if (row.leadEmail) {
      const resolvedId = emailToId.get(row.leadEmail.trim().toLowerCase());
      if (!resolvedId) {
        result.errors.push({ row: rowNum, email, message: `leadEmail ${row.leadEmail} no encontrado en el tenant` });
        continue;
      }
      leadId = resolvedId;
    }

    // Invite via Supabase
    try {
      const { data: inviteData, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
        email,
        { data: { name: parsed.data.name } },
      );

      if (inviteError || !inviteData.user) {
        result.errors.push({ row: rowNum, email, message: inviteError?.message ?? 'Error al enviar invitación' });
        continue;
      }

      const areaVal = row.area?.trim().toLowerCase();
      const validAreas = ['bi', 'dev', 'rpa', 'qa'];

      await db.insert(users).values({
        id: inviteData.user.id,
        tenantId,
        email,
        name: parsed.data.name,
        role: parsed.data.role,
        area: (areaVal && validAreas.includes(areaVal) ? areaVal : null) as 'bi' | 'dev' | 'rpa' | 'qa' | null,
        canRegisterProjects: parsed.data.canProjects,
        canRegisterSupport: parsed.data.canSupport,
        active: true,
        invitedBy: actorId,
        leadId,
      });

      await admin.auth.admin.updateUserById(inviteData.user.id, {
        app_metadata: { app_id: 'celora', tenant_id: tenantId, role: parsed.data.role },
      });

      // Track in maps so subsequent rows can reference this email as lead
      emailToId.set(email, inviteData.user.id);
      existingEmails.add(email);

      result.created.push(email);
      result.processed++;

      await emitAudit({
        actorId,
        tenantId,
        action: 'bulk_import_invite',
        entity: 'user',
        entityId: inviteData.user.id,
        diff: { email, role: parsed.data.role, row: rowNum },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error inesperado';
      result.errors.push({ row: rowNum, email, message: msg });
    }
  }

  return { success: true, data: result };
}

type ActionResult<T = undefined> = Promise<{
  error?: string;
  success?: true;
  data?: T;
}>;

// ─── Self update (name, rememberMe) ──────────────────────────────────────────

export async function updateSelf(input: unknown): ActionResult<User> {
  let session;
  try {
    // Any authenticated user (except platform_admin who has no tenant — allowed anyway)
    session = await requireRole('consultor', 'lead', 'owner', 'platform_admin');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = updateSelfSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  if (!parsed.data.name && parsed.data.rememberMe === undefined) {
    return { error: 'No hay campos para actualizar' };
  }

  const { id: actorId, tenantId } = session.user;

  const [updated] = await db
    .update(users)
    .set({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.rememberMe !== undefined ? { rememberMe: parsed.data.rememberMe } : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, actorId))
    .returning();

  await emitAudit({
    actorId,
    tenantId: tenantId ?? null,
    action: 'update_self',
    entity: 'user',
    entityId: actorId,
    diff: parsed.data,
  });

  return { success: true, data: updated };
}

// ─── Admin update (owner changes role/active/permissions) ────────────────────

export async function adminUpdateUser(input: unknown): ActionResult<User> {
  let session;
  try {
    session = await requireRole('owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = adminUpdateUserSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Owner sin tenant asignado' };

  const { userId, ...fields } = parsed.data;

  // Prevent owner from editing themselves via this action (use updateSelf)
  if (userId === actorId) {
    return { error: 'Usa tu perfil para editar tus propios datos' };
  }

  // Verify target belongs to same tenant
  const [target] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
    .limit(1);

  if (!target) return { error: 'Usuario no encontrado en tu tenant' };

  // Cannot promote to platform_admin via this action
  if (fields.role === undefined || fields.role !== 'owner') {
    // ok
  }

  const updatePayload: Partial<typeof users.$inferInsert> = {};
  if (fields.role !== undefined) updatePayload.role = fields.role;
  if (fields.active !== undefined) updatePayload.active = fields.active;
  if (fields.canRegisterProjects !== undefined) updatePayload.canRegisterProjects = fields.canRegisterProjects;
  if (fields.canRegisterSupport !== undefined) updatePayload.canRegisterSupport = fields.canRegisterSupport;
  if (fields.area !== undefined) updatePayload.area = fields.area ?? null;
  if ('leadId' in fields) updatePayload.leadId = fields.leadId ?? null;

  const [updated] = await db
    .update(users)
    .set({ ...updatePayload, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'admin_update',
    entity: 'user',
    entityId: userId,
    diff: fields,
  });

  return { success: true, data: updated };
}

// ─── Deactivate user (owner only) ────────────────────────────────────────────

export async function deactivateUser(input: unknown): ActionResult {
  let session;
  try {
    session = await requireRole('owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = deactivateUserSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Owner sin tenant asignado' };

  const { userId } = parsed.data;

  if (userId === actorId) {
    return { error: 'No puedes desactivarte a ti mismo' };
  }

  const [target] = await db
    .select({ id: users.id, active: users.active })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
    .limit(1);

  if (!target) return { error: 'Usuario no encontrado en tu tenant' };

  // Idempotent: already inactive → no-op
  if (!target.active) return { success: true };

  await db
    .update(users)
    .set({ active: false, updatedAt: new Date() })
    .where(eq(users.id, userId));

  await emitAudit({
    actorId,
    tenantId,
    action: 'deactivate',
    entity: 'user',
    entityId: userId,
  });

  return { success: true };
}
