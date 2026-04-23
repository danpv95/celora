import { redirect } from 'next/navigation';
import { and, eq, gte, lte, isNull } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, timeEntries } from '@/db/schema';
import { getSession } from '@/lib/auth/session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { TreeNode } from '@/components/tree/tree-node';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface TreeUser {
  id: string;
  name: string;
  email: string;
  role: string;
  area: string | null;
  active: boolean;
  totalHoursToday: number;
  totalHoursWeek: number;
  children: TreeUser[];
}

export default async function EquipoArbolPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'platform_admin') redirect('/platform');
  if (session.role === 'lead') redirect('/equipo');
  if (session.role === 'consultor') redirect('/hoy');

  const { user } = session;
  const tenantId = user.tenantId!;

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const dayOfWeek = now.getDay(); // 0=Sun,6=Sat
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  // Week start (Monday)
  const daysFromMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - daysFromMon);
  const weekStartStr = weekStart.toISOString().split('T')[0];

  const [allUsers, todayEntries, weekEntries] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        area: users.area,
        active: users.active,
        leadId: users.leadId,
      })
      .from(users)
      .where(eq(users.tenantId, tenantId))
      .orderBy(users.name),

    db
      .select({ userId: timeEntries.userId, hours: timeEntries.hours })
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.tenantId, tenantId),
          eq(timeEntries.date, todayStr),
          isNull(timeEntries.deletedAt),
        ),
      ),

    db
      .select({ userId: timeEntries.userId, hours: timeEntries.hours })
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.tenantId, tenantId),
          gte(timeEntries.date, weekStartStr),
          lte(timeEntries.date, todayStr),
          isNull(timeEntries.deletedAt),
        ),
      ),
  ]);

  // Aggregate hours
  const todayMap = new Map<string, number>();
  for (const e of todayEntries) {
    todayMap.set(e.userId, (todayMap.get(e.userId) ?? 0) + Number(e.hours));
  }
  const weekMap = new Map<string, number>();
  for (const e of weekEntries) {
    weekMap.set(e.userId, (weekMap.get(e.userId) ?? 0) + Number(e.hours));
  }

  // Build tree
  const userMap = new Map<string, TreeUser>();
  for (const u of allUsers) {
    userMap.set(u.id, {
      ...u,
      totalHoursToday: todayMap.get(u.id) ?? 0,
      totalHoursWeek: weekMap.get(u.id) ?? 0,
      children: [],
    });
  }

  // Build tree: owner (role='owner' && no leadId) is the single root.
  // Users with no leadId but non-owner role are orphans → shown separately.
  const roots: TreeUser[] = [];
  const orphans: TreeUser[] = [];

  for (const u of allUsers) {
    const node = userMap.get(u.id)!;
    if (!u.leadId) {
      if (u.role === 'owner') {
        // Owner appears exactly once as root — deduplicate in case of data anomaly
        if (!roots.find((r) => r.id === u.id)) {
          roots.push(node);
        }
      } else {
        // No leadId and not owner → orphan
        orphans.push(node);
      }
    } else {
      const parent = userMap.get(u.leadId);
      if (parent) {
        parent.children.push(node);
      } else {
        // leadId set but not found in tenant → treat as orphan
        orphans.push(node);
      }
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Árbol jerárquico"
        description={`Vista de equipo • ${todayStr}`}
      />

      <div className="flex items-center gap-2">
        <Button asChild variant="outline" size="sm" className="gap-1">
          <Link href="/equipo">
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a Equipo
          </Link>
        </Button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" /> ≥7h hoy</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> 4-6.9h hoy</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> &lt;4h hoy</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-zinc-600 inline-block" /> Fin de semana</span>
      </div>

      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">Jerarquía ({allUsers.length} usuarios)</CardTitle>
        </CardHeader>
        <CardContent className="px-2 pb-4">
          <div className="divide-y divide-zinc-800/40">
            {roots.map((u) => (
              <TreeNode key={u.id} user={u} depth={0} isWeekend={isWeekend} />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Orphans section */}
      {orphans.length > 0 && (
        <Card>
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-base text-zinc-400">
              Sin líder asignado ({orphans.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4">
            <div className="divide-y divide-zinc-800/40">
              {orphans.map((u) => (
                <TreeNode key={u.id} user={u} depth={0} isWeekend={isWeekend} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
