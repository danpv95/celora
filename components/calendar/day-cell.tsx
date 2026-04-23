'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { InitiativeCombobox } from '@/components/forms/initiative-combobox';
import { createTimeEntry } from '@/actions/time-entries';
import type { InitiativeOption } from '@/components/forms/initiative-combobox';
import { Plus } from 'lucide-react';

export interface CalendarEntry {
  id: string;
  date: string;
  kind: 'project' | 'support';
  hours: number;
  notes: string | null;
  status: string;
  initiativeName: string | null;
  clientName: string | null;
}

export interface CalendarStage {
  id: string;
  name: string;
}

export interface CalendarActivityType {
  id: string;
  name: string;
}

interface DayCellProps {
  day: number;
  dateStr: string;
  isWeekend: boolean;
  isToday: boolean;
  isCurrentMonth: boolean;
  entries: CalendarEntry[];
  initiatives?: InitiativeOption[];
  stages?: CalendarStage[];
  activityTypes?: CalendarActivityType[];
  /** When provided, renders in mobile vertical mode with the label (e.g. "lun 23 abr") */
  mobileLabel?: string;
}

function cellBg(totalHours: number, isWeekend: boolean, hasEntries: boolean): string {
  if (isWeekend) return 'bg-zinc-900/40';
  if (!hasEntries) return 'bg-zinc-900/20';
  if (totalHours >= 8) return 'bg-green-950/50 border-green-900';
  if (totalHours >= 6) return 'bg-amber-950/50 border-amber-900';
  return 'bg-red-950/40 border-red-900';
}

function hoursColor(totalHours: number, isWeekend: boolean): string {
  if (isWeekend) return 'text-zinc-500';
  if (totalHours >= 8) return 'text-green-400';
  if (totalHours >= 6) return 'text-amber-400';
  if (totalHours > 0) return 'text-red-400';
  return 'text-zinc-600';
}

const STATUS_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive'> = {
  pending: 'secondary',
  approved: 'default',
  rejected: 'destructive',
};
const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  approved: 'Aprobado',
  rejected: 'Rechazado',
};

const selectCls =
  'w-full px-3 py-2 text-sm bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500';

// ─── Inline quick-create form for a specific day ──────────────────────────────

interface QuickCreateFormProps {
  dateStr: string;
  initiatives: InitiativeOption[];
  stages: CalendarStage[];
  activityTypes: CalendarActivityType[];
  onCreated: () => void;
}

function QuickCreateForm({ dateStr, initiatives, stages, activityTypes, onCreated }: QuickCreateFormProps) {
  const [initiativeId, setInitiativeId] = React.useState('');
  const [kind, setKind] = React.useState<'project' | 'support'>('project');
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!initiativeId) { toast.error('Selecciona una iniciativa'); return; }
    const fd = new FormData(e.currentTarget);
    const input = {
      date: dateStr,
      kind,
      initiativeId,
      hours: fd.get('hours') as string,
      stageId: (fd.get('stageId') as string) || null,
      activityTypeId: (fd.get('activityTypeId') as string) || null,
      ticketId: (fd.get('ticketId') as string) || null,
      notes: (fd.get('notes') as string) || null,
    };
    setPending(true);
    try {
      const res = await createTimeEntry(input);
      if (res.error) { toast.error(res.error); }
      else { toast.success('Entrada creada'); (e.target as HTMLFormElement).reset(); setInitiativeId(''); onCreated(); }
    } catch { toast.error('Error al crear entrada'); }
    finally { setPending(false); }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border border-zinc-700 rounded-md p-3 bg-zinc-800/30">
      <p className="text-xs font-medium text-zinc-300">Nueva entrada — {dateStr}</p>

      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2 flex flex-col gap-1">
          <Label className="text-xs text-zinc-500">Tipo</Label>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as 'project' | 'support')}
            className={selectCls}
          >
            <option value="project">Proyecto</option>
            <option value="support">Soporte</option>
          </select>
        </div>

        <div className="col-span-2 flex flex-col gap-1">
          <Label className="text-xs text-zinc-500">Iniciativa *</Label>
          <InitiativeCombobox
            initiatives={initiatives}
            value={initiativeId}
            onChange={setInitiativeId}
            required
            name="initiativeId"
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs text-zinc-500">Horas *</Label>
          <Input type="number" name="hours" min="0.25" max="24" step="0.25" placeholder="8" required />
        </div>

        {kind === 'support' && (
          <>
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-zinc-500">Etapa</Label>
              <select name="stageId" className={selectCls}>
                <option value="">—</option>
                {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-zinc-500">Tipo actividad</Label>
              <select name="activityTypeId" className={selectCls}>
                <option value="">—</option>
                {activityTypes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </>
        )}

        <div className="col-span-2 flex flex-col gap-1">
          <Label className="text-xs text-zinc-500">Notas</Label>
          <Input type="text" name="notes" placeholder="Descripción breve…" maxLength={2000} />
        </div>
      </div>

      <Button type="submit" size="sm" className="w-full" disabled={pending}>
        {pending ? 'Guardando…' : 'Crear entrada'}
      </Button>
    </form>
  );
}

// ─── DayCell ─────────────────────────────────────────────────────────────────

export function DayCell({
  day,
  dateStr,
  isWeekend,
  isToday,
  isCurrentMonth,
  entries,
  initiatives = [],
  stages = [],
  activityTypes = [],
  mobileLabel,
}: DayCellProps) {
  const router = useRouter();
  const totalHours = entries.reduce((sum, e) => sum + e.hours, 0);
  const hasEntries = entries.length > 0;
  const previewEntries = entries.slice(0, 2);
  const [showCreate, setShowCreate] = React.useState(false);

  // Mobile vertical layout: show more entries (up to 3) and the full day label
  const isMobileMode = mobileLabel !== undefined;
  const mobilePreviewEntries = entries.slice(0, 3);

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          className={cn(
            'border border-zinc-800 rounded-md text-left w-full transition hover:ring-1 hover:ring-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-500',
            isMobileMode ? 'p-3 min-h-[64px]' : 'min-h-[90px] p-2',
            cellBg(totalHours, isWeekend, hasEntries),
            !isCurrentMonth && 'opacity-30',
            isToday && 'ring-1 ring-zinc-400',
          )}
        >
          {isMobileMode ? (
            /* Mobile layout: horizontal with day label on left, hours + entries on right */
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-20">
                <span className={cn('text-xs font-semibold capitalize', isToday ? 'text-white' : 'text-zinc-300')}>
                  {mobileLabel}
                </span>
                {isWeekend && <span className="block text-[10px] text-zinc-600">fin sem.</span>}
              </div>
              <div className="flex-1 min-w-0">
                <div className={cn('text-sm font-bold leading-tight mb-1', hoursColor(totalHours, isWeekend))}>
                  {totalHours > 0 ? `${totalHours.toFixed(1)}h` : isWeekend ? '—' : '—'}
                </div>
                <div className="space-y-0.5">
                  {mobilePreviewEntries.map((e) => (
                    <div key={e.id} className="text-xs text-zinc-500 truncate leading-tight">
                      · {e.clientName ? `[${e.clientName}] ` : ''}{e.initiativeName ?? 'Sin nombre'}
                    </div>
                  ))}
                  {entries.length > 3 && (
                    <div className="text-xs text-zinc-600">+{entries.length - 3} más</div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Desktop layout: original compact grid cell */
            <>
              {/* Day number */}
              <div className="flex items-center justify-between mb-1">
                <span className={cn('text-xs font-medium', isToday ? 'text-white' : 'text-zinc-400')}>
                  {day}
                </span>
                {isWeekend && <span className="text-xs text-zinc-600">fin sem.</span>}
              </div>

              {/* Total hours */}
              {(hasEntries || !isWeekend) && (
                <div className={cn('text-xl font-bold leading-tight', hoursColor(totalHours, isWeekend))}>
                  {totalHours > 0 ? `${totalHours.toFixed(1)}h` : isWeekend ? '' : '—'}
                </div>
              )}

              {/* Mini initiative bullets */}
              <div className="mt-1 space-y-0.5">
                {previewEntries.map((e) => (
                  <div key={e.id} className="text-xs text-zinc-500 truncate leading-tight">
                    · {e.clientName ? `[${e.clientName}] ` : ''}{e.initiativeName ?? 'Sin nombre'}
                  </div>
                ))}
                {entries.length > 2 && (
                  <div className="text-xs text-zinc-600">+{entries.length - 2} más</div>
                )}
              </div>
            </>
          )}
        </button>
      </SheetTrigger>

      <SheetContent side="right" className="w-full sm:max-w-md bg-zinc-900 border-zinc-800 text-zinc-100">
        <SheetHeader>
          <SheetTitle className="text-base">
            {dateStr} · {totalHours.toFixed(2)}h total
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-3 overflow-y-auto max-h-[calc(100vh-8rem)] pr-1">
          {entries.length === 0 ? (
            <p className="text-sm text-zinc-500">Sin entradas para este día.</p>
          ) : (
            entries.map((e) => (
              <div
                key={e.id}
                className="rounded-md border border-zinc-800 bg-zinc-800/40 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium truncate">
                    {e.clientName ? `[${e.clientName}] ` : ''}{e.initiativeName ?? 'Sin nombre'}
                  </span>
                  <Badge
                    variant={STATUS_VARIANTS[e.status] ?? 'secondary'}
                    className="text-xs shrink-0"
                  >
                    {STATUS_LABELS[e.status] ?? e.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 text-xs text-zinc-400">
                  <span className="font-medium text-zinc-200">{Number(e.hours).toFixed(2)}h</span>
                  <span>{e.kind === 'project' ? 'Proyecto' : 'Soporte'}</span>
                </div>
                {e.notes && (
                  <p className="text-xs text-zinc-500 line-clamp-2">{e.notes}</p>
                )}
              </div>
            ))
          )}

          {/* Agregar entrada button */}
          {initiatives.length > 0 && (
            <div className="pt-2">
              {!showCreate ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full gap-2 text-xs"
                  onClick={() => setShowCreate(true)}
                >
                  <Plus className="h-4 w-4" />
                  Crear entrada este día
                </Button>
              ) : (
                <QuickCreateForm
                  dateStr={dateStr}
                  initiatives={initiatives}
                  stages={stages}
                  activityTypes={activityTypes}
                  onCreated={() => {
                    setShowCreate(false);
                    router.refresh();
                  }}
                />
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
