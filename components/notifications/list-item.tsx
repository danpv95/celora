import { formatNotificationIcon, formatRelativeTime } from '@/lib/notifications/types';
import type { NotificationItem } from '@/lib/notifications/types';

interface NotificationListItemProps {
  item: NotificationItem;
}

export function NotificationListItem({ item }: NotificationListItemProps) {
  const icon = formatNotificationIcon(item.type);
  const time = formatRelativeTime(new Date(item.createdAt));
  const isUnread = item.readAt === null;

  return (
    <div
      className={[
        'flex items-start gap-3 px-4 py-3 transition-colors',
        isUnread
          ? 'bg-zinc-800/60 hover:bg-zinc-800'
          : 'hover:bg-zinc-900/60',
      ].join(' ')}
    >
      {/* Icon */}
      <span className="text-base leading-none mt-0.5 shrink-0" aria-hidden="true">
        {icon}
      </span>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <p
          className={[
            'text-sm leading-snug truncate',
            isUnread ? 'text-zinc-100 font-medium' : 'text-zinc-300',
          ].join(' ')}
        >
          {item.title}
        </p>
        {item.body && (
          <p className="text-xs text-zinc-400 mt-0.5 line-clamp-2">{item.body}</p>
        )}
        <p className="text-[11px] text-zinc-500 mt-1">{time}</p>
      </div>

      {/* Unread dot */}
      {isUnread && (
        <span className="shrink-0 mt-1.5 h-2 w-2 rounded-full bg-blue-500" aria-label="No leída" />
      )}
    </div>
  );
}
