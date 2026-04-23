import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { LogoutButton } from '@/components/auth/logout-button';
import { NotificationBell } from '@/components/notifications/bell';
import { getUnreadCount, listNotifications } from '@/actions/notifications';
import { NavLink } from '@/components/layout/nav-link';
import { MobileNav } from '@/components/layout/mobile-nav';

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'platform_admin') redirect('/hoy');

  const [countRes, listRes] = await Promise.all([
    getUnreadCount(),
    listNotifications({ limit: 10 }),
  ]);
  const initialCount = countRes.data ?? 0;
  const initialItems = listRes.data ?? [];

  const navLinks = [
    { href: '/platform', label: 'Home' },
    { href: '/platform/tenants', label: 'Tenants' },
    { href: '/platform/usuarios', label: 'Usuarios' },
    { href: '/platform/audit', label: 'Audit logs' },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top nav */}
      <header className="border-b border-zinc-800 bg-zinc-900">
        <div className="max-w-7xl mx-auto px-4 h-12 flex items-center justify-between gap-4">
          {/* Mobile hamburger */}
          <MobileNav links={navLinks} />

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1 flex-1">
            {navLinks.map((link) => (
              <NavLink key={link.href} href={link.href}>{link.label}</NavLink>
            ))}
          </div>

          {/* Right side — always visible */}
          <div className="flex items-center gap-3 shrink-0">
            <NotificationBell initialCount={initialCount} initialItems={initialItems} />
            <span className="text-xs text-zinc-500 hidden sm:block">
              {session.user.name} · <span className="uppercase text-amber-400">platform_admin</span>
            </span>
            <LogoutButton source={session.source} />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
