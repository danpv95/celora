import { db } from '@/db/client';
import { auditLogs } from '@/db/schema';

export interface AuditParams {
  actorId: string;
  tenantId: string | null;
  action: string;
  entity: string;
  entityId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  diff?: Record<string, any> | null;
}

/**
 * Inserts an audit log entry. Fire-and-forget safe — errors are swallowed
 * so they never break the main action flow. Log to console for observability.
 */
export async function emitAudit(params: AuditParams): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorId: params.actorId,
      tenantId: params.tenantId,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId,
      diff: params.diff ?? null,
    });
  } catch (err) {
    console.error('[audit] Failed to insert audit log', { params, err });
  }
}
