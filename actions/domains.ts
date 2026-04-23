'use server';

import { and, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { allowedEmailDomains, users, type AllowedEmailDomain } from '@/db/schema';
import { requireRole } from '@/lib/auth/session';
import { emitAudit } from '@/lib/audit/log';
import { emitNotification } from '@/lib/notifications/emit';
import { addDomainSchema, removeDomainSchema } from '@/lib/validations/domains';

type ActionResult<T = undefined> = Promise<{
  error?: string;
  success?: true;
  data?: T;
}>;

// ─── Add domain ───────────────────────────────────────────────────────────────

export async function addAllowedDomain(input: unknown): ActionResult<AllowedEmailDomain> {
  let session;
  try {
    session = await requireRole('owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = addDomainSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Owner sin tenant asignado' };

  // Lowercase is guaranteed by Zod schema transform
  const domain = parsed.data.domain;

  // Idempotent: domain already registered for this tenant → no-op success
  const [existing] = await db
    .select({ id: allowedEmailDomains.id })
    .from(allowedEmailDomains)
    .where(
      and(
        eq(allowedEmailDomains.tenantId, tenantId),
        eq(allowedEmailDomains.domain, domain),
      ),
    )
    .limit(1);

  if (existing) return { success: true };

  const [row] = await db
    .insert(allowedEmailDomains)
    .values({
      tenantId,
      domain,
      createdBy: actorId,
    })
    .returning();

  await emitAudit({
    actorId,
    tenantId,
    action: 'add_domain',
    entity: 'allowed_email_domain',
    entityId: row.id,
    diff: { domain },
  });

  // Notify all owners of the tenant about the new domain
  const ownerRows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.tenantId, tenantId), eq(users.role, 'owner'), eq(users.active, true)));

  await Promise.all(
    ownerRows.map((owner) =>
      emitNotification({
        userId: owner.id,
        tenantId,
        type: 'domain_added',
        title: 'Nuevo dominio habilitado',
        body: `El dominio @${domain} fue agregado a la lista de dominios autorizados.`,
        data: { domain, domainId: row.id },
      }),
    ),
  );

  return { success: true, data: row };
}

// ─── Remove domain ────────────────────────────────────────────────────────────

export async function removeAllowedDomain(input: unknown): ActionResult {
  let session;
  try {
    session = await requireRole('owner');
  } catch {
    return { error: 'No autorizado' };
  }

  const parsed = removeDomainSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { tenantId, id: actorId } = session.user;
  if (!tenantId) return { error: 'Owner sin tenant asignado' };

  const [existing] = await db
    .select()
    .from(allowedEmailDomains)
    .where(
      and(
        eq(allowedEmailDomains.id, parsed.data.domainId),
        eq(allowedEmailDomains.tenantId, tenantId),
      ),
    )
    .limit(1);

  // Idempotent: not found → no-op success
  if (!existing) return { success: true };

  await db
    .delete(allowedEmailDomains)
    .where(eq(allowedEmailDomains.id, parsed.data.domainId));

  await emitAudit({
    actorId,
    tenantId,
    action: 'remove_domain',
    entity: 'allowed_email_domain',
    entityId: parsed.data.domainId,
    diff: { domain: existing.domain },
  });

  return { success: true };
}
