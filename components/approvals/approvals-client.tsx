'use client';

import * as React from 'react';
import Link from 'next/link';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { TimeEntryApprovalButtons, NoveltyApprovalButtons } from '@/components/approvals/approval-buttons';
import { BatchApprovalBar } from '@/components/approvals/batch-approval-bar';
import { batchApproveTimeEntries, batchRejectTimeEntries } from '@/actions/time-entries';
import { batchApproveNovelties, batchRejectNovelties } from '@/actions/novelties';
import { CheckCircle, CalendarOff } from 'lucide-react';

const NOVELTY_LABELS: Record<string, string> = {
  vacation: 'Vacaciones',
  sick_leave: 'Licencia médica',
  permit: 'Permiso',
  holiday: 'Festivo',
  training: 'Capacitación',
};

interface PendingEntry {
  id: string;
  date: string;
  kind: string;
  hours: string;
  notes: string | null;
  userName: string | null;
  initiativeName: string | null;
  clientName: string | null;
}

interface PendingNovelty {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  notes: string | null;
  userName: string | null;
}

interface ApprovalsClientProps {
  tab: string;
  pendingEntries: PendingEntry[];
  pendingNovelties: PendingNovelty[];
}

export function ApprovalsClient({
  tab,
  pendingEntries,
  pendingNovelties,
}: ApprovalsClientProps) {
  const [selectedEntries, setSelectedEntries] = React.useState<Set<string>>(new Set());
  const [selectedNovelties, setSelectedNovelties] = React.useState<Set<string>>(new Set());

  function toggleEntry(id: string) {
    setSelectedEntries((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllEntries(checked: boolean) {
    setSelectedEntries(checked ? new Set(pendingEntries.map((e) => e.id)) : new Set());
  }

  function toggleNovelty(id: string) {
    setSelectedNovelties((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllNovelties(checked: boolean) {
    setSelectedNovelties(checked ? new Set(pendingNovelties.map((n) => n.id)) : new Set());
  }

  const allEntriesSelected = pendingEntries.length > 0 && selectedEntries.size === pendingEntries.length;
  const allNoveltiesSelected = pendingNovelties.length > 0 && selectedNovelties.size === pendingNovelties.length;

  return (
    <>
      {/* Tab nav */}
      <div className="flex gap-2 border-b border-zinc-800">
        <Link
          href="/aprobaciones?tab=horas"
          className={`px-4 py-2 text-sm border-b-2 -mb-px transition ${
            tab === 'horas'
              ? 'border-zinc-400 text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          Horas pendientes ({pendingEntries.length})
        </Link>
        <Link
          href="/aprobaciones?tab=novedades"
          className={`px-4 py-2 text-sm border-b-2 -mb-px transition ${
            tab === 'novedades'
              ? 'border-zinc-400 text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          Novedades pendientes ({pendingNovelties.length})
        </Link>
      </div>

      {/* Batch bar for hours */}
      {tab === 'horas' && (
        <BatchApprovalBar
          selectedIds={selectedEntries}
          onClearSelection={() => setSelectedEntries(new Set())}
          onApprove={batchApproveTimeEntries}
          onReject={batchRejectTimeEntries}
          entryLabels={new Map(
            pendingEntries.map((e) => [
              e.id,
              `${e.date} · ${e.userName ?? '?'} · ${e.clientName ? `[${e.clientName}] ` : ''}${e.initiativeName ?? 'Sin nombre'} · ${Number(e.hours).toFixed(2)}h`,
            ]),
          )}
        />
      )}

      {/* Batch bar for novelties */}
      {tab === 'novedades' && (
        <BatchApprovalBar
          selectedIds={selectedNovelties}
          onClearSelection={() => setSelectedNovelties(new Set())}
          onApprove={batchApproveNovelties}
          onReject={batchRejectNovelties}
          entryLabels={new Map(
            pendingNovelties.map((n) => [
              n.id,
              `${n.userName ?? '?'} · ${NOVELTY_LABELS[n.type] ?? n.type} · ${n.startDate} → ${n.endDate}`,
            ]),
          )}
        />
      )}

      {tab === 'horas' && (
        <Card>
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-base">Registros de horas pendientes</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {pendingEntries.length === 0 ? (
              <EmptyState
                icon={CheckCircle}
                title="Sin horas pendientes"
                description="Todos los registros de horas están al día."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">
                      <input
                        type="checkbox"
                        checked={allEntriesSelected}
                        onChange={(e) => toggleAllEntries(e.target.checked)}
                        className="h-4 w-4 rounded border-zinc-600 bg-zinc-800 text-zinc-100 accent-zinc-400 cursor-pointer"
                        aria-label="Seleccionar todos"
                      />
                    </TableHead>
                    <TableHead>Consultor</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Iniciativa</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Horas</TableHead>
                    <TableHead>Notas</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingEntries.map((e) => (
                    <TableRow
                      key={e.id}
                      className={selectedEntries.has(e.id) ? 'bg-zinc-800/40' : ''}
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedEntries.has(e.id)}
                          onChange={() => toggleEntry(e.id)}
                          className="h-4 w-4 rounded border-zinc-600 bg-zinc-800 accent-zinc-400 cursor-pointer"
                          aria-label={`Seleccionar entrada ${e.id}`}
                        />
                      </TableCell>
                      <TableCell>{e.userName}</TableCell>
                      <TableCell className="whitespace-nowrap">{e.date}</TableCell>
                      <TableCell>
                        {e.clientName && <span className="text-zinc-500">[{e.clientName}] </span>}
                        {e.initiativeName}
                      </TableCell>
                      <TableCell>{e.kind === 'project' ? 'Proyecto' : 'Soporte'}</TableCell>
                      <TableCell>{Number(e.hours).toFixed(2)}h</TableCell>
                      <TableCell className="max-w-xs truncate text-zinc-500">{e.notes ?? '—'}</TableCell>
                      <TableCell>
                        <TimeEntryApprovalButtons entryId={e.id} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'novedades' && (
        <Card>
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-base">Novedades pendientes</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {pendingNovelties.length === 0 ? (
              <EmptyState
                icon={CalendarOff}
                title="Sin novedades pendientes"
                description="No hay novedades de equipo pendientes de aprobación."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">
                      <input
                        type="checkbox"
                        checked={allNoveltiesSelected}
                        onChange={(e) => toggleAllNovelties(e.target.checked)}
                        className="h-4 w-4 rounded border-zinc-600 bg-zinc-800 accent-zinc-400 cursor-pointer"
                        aria-label="Seleccionar todas"
                      />
                    </TableHead>
                    <TableHead>Consultor</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Desde</TableHead>
                    <TableHead>Hasta</TableHead>
                    <TableHead>Notas</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingNovelties.map((n) => (
                    <TableRow
                      key={n.id}
                      className={selectedNovelties.has(n.id) ? 'bg-zinc-800/40' : ''}
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedNovelties.has(n.id)}
                          onChange={() => toggleNovelty(n.id)}
                          className="h-4 w-4 rounded border-zinc-600 bg-zinc-800 accent-zinc-400 cursor-pointer"
                          aria-label={`Seleccionar novedad ${n.id}`}
                        />
                      </TableCell>
                      <TableCell>{n.userName}</TableCell>
                      <TableCell>{NOVELTY_LABELS[n.type] ?? n.type}</TableCell>
                      <TableCell className="whitespace-nowrap">{n.startDate}</TableCell>
                      <TableCell className="whitespace-nowrap">{n.endDate}</TableCell>
                      <TableCell className="max-w-xs truncate text-zinc-500">{n.notes ?? '—'}</TableCell>
                      <TableCell>
                        <NoveltyApprovalButtons noveltyId={n.id} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
