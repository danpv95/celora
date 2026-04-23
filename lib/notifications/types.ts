import type { Notification } from '@/db/schema';

// ─── Re-export enum values ────────────────────────────────────────────────────

export type NotificationType = Notification['type'];

export const NOTIFICATION_TYPES = [
  'account_activated',
  'time_entry_approved',
  'time_entry_rejected',
  'novelty_approved',
  'novelty_rejected',
  'user_invited',
  'domain_added',
  'custom',
] as const satisfies NotificationType[];

// ─── Icon helper ──────────────────────────────────────────────────────────────

export function formatNotificationIcon(type: NotificationType): string {
  switch (type) {
    case 'account_activated':
      return '✅';
    case 'time_entry_approved':
      return '✔️';
    case 'time_entry_rejected':
      return '❌';
    case 'novelty_approved':
      return '📅';
    case 'novelty_rejected':
      return '🚫';
    case 'user_invited':
      return '📨';
    case 'domain_added':
      return '🔗';
    case 'custom':
      return '🔔';
    default:
      return '🔔';
  }
}

// ─── Relative time helper ─────────────────────────────────────────────────────

export function formatRelativeTime(date: Date): string {
  const now = Date.now();
  const diffMs = now - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

  if (diffSec < 60) return 'hace un momento';
  if (diffMin < 60) return rtf.format(-diffMin, 'minute');
  if (diffHour < 24) return rtf.format(-diffHour, 'hour');
  if (diffDay === 1) return 'ayer';
  if (diffDay < 7) return rtf.format(-diffDay, 'day');
  return date.toLocaleDateString('es', { day: 'numeric', month: 'short' });
}

// ─── Notification item shape (used in components) ─────────────────────────────

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  data: Record<string, unknown> | null;
  readAt: Date | null;
  createdAt: Date;
};
