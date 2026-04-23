'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Bell } from 'lucide-react';
import {
  getUnreadCount,
  listNotifications,
  markAsRead,
  markAllAsRead,
} from '@/actions/notifications';
import { NotificationListItem } from './list-item';
import type { NotificationItem } from '@/lib/notifications/types';

const POLL_INTERVAL_MS = 30_000;
const PREVIEW_COUNT = 10;

interface BellProps {
  initialCount: number;
  initialItems: NotificationItem[];
}

export function NotificationBell({ initialCount, initialItems }: BellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [items, setItems] = useState<NotificationItem[]>(initialItems);
  const [, startTransition] = useTransition();
  const popoverRef = useRef<HTMLDivElement>(null);

  // ─── Fetch latest state ───────────────────────────────────────────────────

  const refresh = useCallback(async () => {
    const [countRes, listRes] = await Promise.all([
      getUnreadCount(),
      listNotifications({ limit: PREVIEW_COUNT }),
    ]);
    if (countRes.data !== undefined) setCount(countRes.data);
    if (listRes.data) setItems(listRes.data);
  }, []);

  // ─── Polling every 30s (skip when tab hidden) ─────────────────────────────

  useEffect(() => {
    const id = setInterval(() => {
      // Skip polling if tab is hidden — resume on next tick when tab becomes visible
      if (document.visibilityState === 'hidden') return;
      void refresh();
    }, POLL_INTERVAL_MS);

    // Resume immediately when tab becomes visible again
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refresh]);

  // ─── Close on outside click ───────────────────────────────────────────────

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  // ─── Handlers ────────────────────────────────────────────────────────────

  function handleToggle() {
    const willOpen = !open;
    setOpen(willOpen);
    if (willOpen) void refresh();
  }

  function handleItemClick(item: NotificationItem) {
    startTransition(async () => {
      if (!item.readAt) {
        await markAsRead(item.id);
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date() } : n)),
        );
        setCount((c) => Math.max(0, c - 1));
      }
      const url = (item.data as { url?: string } | null)?.url;
      if (url) {
        setOpen(false);
        router.push(url);
      }
    });
  }

  function handleMarkAll() {
    startTransition(async () => {
      await markAllAsRead();
      const now = new Date();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? now })));
      setCount(0);
    });
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  const hasUnread = count > 0;

  return (
    <div className="relative" ref={popoverRef}>
      {/* Bell button */}
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Notificaciones${hasUnread ? `, ${count} sin leer` : ''}`}
        className="relative flex items-center justify-center h-9 w-9 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
        data-tour="notification-bell"
      >
        <Bell className="h-5 w-5" />
        {hasUnread && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-[10px] font-bold text-white leading-none">
            {count > 99 ? '99' : count}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-zinc-800 bg-zinc-950 shadow-xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
            <span className="text-sm font-semibold text-zinc-100">Notificaciones</span>
            {hasUnread && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
              >
                Marcar todas leídas
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-zinc-800/60">
            {items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-zinc-500">
                Sin notificaciones
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="w-full text-left"
                  onClick={() => handleItemClick(item)}
                >
                  <NotificationListItem item={item} />
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <div className="border-t border-zinc-800 px-4 py-2.5 text-center">
              <button
                type="button"
                onClick={() => { setOpen(false); router.push('/notificaciones'); }}
                className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                Ver todas
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
