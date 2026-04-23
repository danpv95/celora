import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { LogoutButton } from '@/components/auth/logout-button';
import { NotificationBell } from '@/components/notifications/bell';
import { getUnreadCount, listNotifications } from '@/actions/notifications';
import { NavLink } from '@/components/layout/nav-link';
import { MobileNav } from '@/components/layout/mobile-nav';
import { hasTourSeen } from '@/actions/onboarding';
import { OnboardingTour } from '@/components/onboarding/tour';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');

  const [countRes, listRes, tourSeen] = await Promise.all([
    getUnreadCount(),
    listNotifications({ limit: 10 }),
    hasTourSeen(),
  ]);
  const initialCount = countRes.data ?? 0;
  const initialItems = listRes.data ?? [];

  const { role } = session;
  const isOwner = role === 'owner';
  const isOwnerOrLead = role === 'owner' || role === 'lead';

  const navLinks = [
    { href: '/hoy', label: 'Hoy' },
    { href: '/calendario', label: 'Calendario' },
    { href: '/novedades', label: 'Novedades' },
    ...(isOwnerOrLead ? [{ href: '/clientes', label: 'Clientes' }] : []),
    ...(isOwnerOrLead ? [{ href: '/iniciativas', label: 'Iniciativas' }] : []),
    ...(isOwnerOrLead ? [{ href: '/aprobaciones', label: 'Aprobaciones' }] : []),
    ...(isOwner ? [{ href: '/equipo', label: 'Equipo' }] : []),
    ...(isOwner ? [{ href: '/dominios', label: 'Dominios' }] : []),
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top nav */}
      <header className="border-b border-zinc-800 bg-zinc-900">
        <div className="max-w-7xl mx-auto px-4 h-12 flex items-center justify-between gap-4">
          {/* Mobile hamburger */}
          <MobileNav links={navLinks} />

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1 flex-wrap flex-1">
            {navLinks.map((link) => (
              <NavLink key={link.href} href={link.href}>{link.label}</NavLink>
            ))}
          </div>

          {/* Right side — always visible */}
          <div className="flex items-center gap-3 shrink-0">
            <NotificationBell initialCount={initialCount} initialItems={initialItems} />
            <span className="text-xs text-zinc-500 hidden sm:block">
              {session.user.name} · <span className="uppercase">{role}</span>
            </span>
            <LogoutButton source={session.source} />
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>

      {/* Onboarding tour — only for consultores on first visit */}
      {!tourSeen && role === 'consultor' && <OnboardingTour />}
    </div>
  );
}
