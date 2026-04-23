'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';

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

function StatusDot({ hoursToday, isWeekend }: { hoursToday: number; isWeekend: boolean }) {
  if (isWeekend) {
    return <span className="inline-block w-2.5 h-2.5 rounded-full bg-zinc-600 shrink-0" title="Fin de semana" />;
  }
  if (hoursToday >= 7) {
    return <span className="inline-block w-2.5 h-2.5 rounded-full bg-green-500 shrink-0" title={`${hoursToday.toFixed(1)}h hoy`} />;
  }
  if (hoursToday >= 4) {
    return <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" title={`${hoursToday.toFixed(1)}h hoy`} />;
  }
  return <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" title={`${hoursToday.toFixed(1)}h hoy`} />;
}

interface TreeNodeProps {
  user: TreeUser;
  depth: number;
  isWeekend: boolean;
}

export function TreeNode({ user, depth, isWeekend }: TreeNodeProps) {
  const paddingLeft = depth * 20;

  return (
    <div>
      <div
        className="flex items-center gap-3 py-2 px-3 rounded-md hover:bg-zinc-800/60 transition group"
        style={{ paddingLeft: `${paddingLeft + 12}px` }}
      >
        <StatusDot hoursToday={user.totalHoursToday} isWeekend={isWeekend} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/equipo/arbol/${user.id}`}
              className="text-sm font-medium text-zinc-100 hover:text-white hover:underline truncate"
            >
              {user.name}
            </Link>
            <Badge variant="outline" className="uppercase text-xs shrink-0">{user.role}</Badge>
            {user.area && (
              <Badge variant="secondary" className="text-xs shrink-0">{user.area.toUpperCase()}</Badge>
            )}
            {!user.active && (
              <Badge variant="secondary" className="text-xs shrink-0 opacity-50">Inactivo</Badge>
            )}
          </div>
          <p className="text-xs text-zinc-500 truncate">{user.email}</p>
        </div>

        <div className="text-right shrink-0 hidden sm:block">
          <p className="text-xs text-zinc-300">
            {user.totalHoursToday.toFixed(1)}h hoy
          </p>
          <p className="text-xs text-zinc-500">
            {user.totalHoursWeek.toFixed(1)}h semana
          </p>
        </div>
      </div>

      {user.children.length > 0 && (
        <div className="border-l border-zinc-800 ml-6">
          {user.children.map((child) => (
            <TreeNode key={child.id} user={child} depth={depth + 1} isWeekend={isWeekend} />
          ))}
        </div>
      )}
    </div>
  );
}
