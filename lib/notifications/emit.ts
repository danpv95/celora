import { db } from '@/db/client';
import { notifications, type Notification } from '@/db/schema';

export type NotificationType = Notification['type'];

export interface NotificationParams {
  userId: string;
  tenantId: string | null;
  type: NotificationType;
  title: string;
  body?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data?: Record<string, any> | null;
}

/**
 * Inserts a notification row. Fire-and-forget safe — errors are swallowed
 * so they never break the main action flow.
 */
export async function emitNotification(params: NotificationParams): Promise<void> {
  try {
    await db.insert(notifications).values({
      userId: params.userId,
      tenantId: params.tenantId,
      type: params.type,
      title: params.title,
      body: params.body ?? null,
      data: params.data ?? null,
    });
  } catch (err) {
    console.error('[notifications] Failed to insert notification', { params, err });
  }
}
