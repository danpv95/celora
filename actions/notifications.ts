'use server';

import { and, desc, eq, isNull, count } from 'drizzle-orm';
import { db } from '@/db/client';
import { notifications } from '@/db/schema';
import { requireSession } from '@/lib/auth/session';
import type { NotificationItem } from '@/lib/notifications/types';

type ActionResult<T = undefined> = Promise<{ error?: string; data?: T }>;

// ─── List notifications ───────────────────────────────────────────────────────

export async function listNotifications(opts?: {
  limit?: number;
  onlyUnread?: boolean;
}): ActionResult<NotificationItem[]> {
  let session;
  try {
    session = await requireSession();
  } catch {
    return { error: 'No autorizado' };
  }

  const limit = Math.min(opts?.limit ?? 50, 50);
  const userId = session.user.id;

  try {
    const conditions = [eq(notifications.userId, userId)];
    if (opts?.onlyUnread) {
      conditions.push(isNull(notifications.readAt));
    }

    const rows = await db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);

    const items: NotificationItem[] = rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      body: r.body,
      data: r.data as Record<string, unknown> | null,
      readAt: r.readAt,
      createdAt: r.createdAt,
    }));

    return { data: items };
  } catch (err) {
    console.error('[notifications] listNotifications error', err);
    return { error: 'Error al cargar notificaciones' };
  }
}

// ─── Unread count ─────────────────────────────────────────────────────────────

export async function getUnreadCount(): ActionResult<number> {
  let session;
  try {
    session = await requireSession();
  } catch {
    return { error: 'No autorizado' };
  }

  try {
    const [result] = await db
      .select({ value: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, session.user.id),
          isNull(notifications.readAt),
        ),
      );

    return { data: result?.value ?? 0 };
  } catch (err) {
    console.error('[notifications] getUnreadCount error', err);
    return { error: 'Error al contar notificaciones' };
  }
}

// ─── Mark one as read ─────────────────────────────────────────────────────────

export async function markAsRead(id: string): ActionResult {
  let session;
  try {
    session = await requireSession();
  } catch {
    return { error: 'No autorizado' };
  }

  try {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.id, id),
          eq(notifications.userId, session.user.id),
          isNull(notifications.readAt),
        ),
      );

    return {};
  } catch (err) {
    console.error('[notifications] markAsRead error', err);
    return { error: 'Error al marcar notificación' };
  }
}

// ─── Mark all as read ────────────────────────────────────────────────────────

export async function markAllAsRead(): ActionResult {
  let session;
  try {
    session = await requireSession();
  } catch {
    return { error: 'No autorizado' };
  }

  try {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.userId, session.user.id),
          isNull(notifications.readAt),
        ),
      );

    return {};
  } catch (err) {
    console.error('[notifications] markAllAsRead error', err);
    return { error: 'Error al marcar notificaciones' };
  }
}
