'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { FormSubmit, SubmitButton } from '@/components/forms/form-submit';
import { InitiativeCombobox } from '@/components/forms/initiative-combobox';
import { CopyYesterdayButton } from '@/components/time-entry/copy-yesterday-dialog';
import { createTimeEntry, getSupportContractStats } from '@/actions/time-entries';
import type { InitiativeOption } from '@/components/forms/initiative-combobox';
import type { RecentInitiative, SupportContractStats } from '@/actions/time-entries';

const selectCls =
  'w-full px-3 py-2 text-sm bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500';

interface Stage {
  id: string;
  name: string;
}

interface ActivityType {
  id: string;
  name: string;
}

interface TimeEntryCreateFormProps {
  initiatives: InitiativeOption[];
  stages: Stage[];
  activityTypes: ActivityType[];
  recentInitiatives: RecentInitiative[];
  todayStr: string;
  /** IDs of initiatives the user is assigned to. When provided the combobox defaults to these only. */
  assignedIds?: string[];
}

export function TimeEntryCreateForm({
  initiatives,
  stages,
  activityTypes,
  recentInitiatives,
  todayStr,
  assignedIds,
}: TimeEntryCreateFormProps) {
  const router = useRouter();
  const [kind, setKind] = React.useState<'project' | 'support'>('project');
  const [initiativeId, setInitiativeId] = React.useState('');
  const [supportStats, setSupportStats] = React.useState<SupportContractStats | null>(null);

  // Fetch support stats when a support-type initiative is selected
  React.useEffect(() => {
    if (!initiativeId) { setSupportStats(null); return; }
    const ini = initiatives.find((i) => i.id === initiativeId);
    if (ini?.type !== 'support') { setSupportStats(null); return; }
    getSupportContractStats(initiativeId).then((res) => {
      setSupportStats(res.data ?? null);
    });
  }, [initiativeId, initiatives]);

  return (
    <div className="space-y-4">
      {/* Recent initiatives chips */}
      {recentInitiatives.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-zinc-500 shrink-0">Recientes:</span>
          {recentInitiatives.map((ri) => (
            <button
              key={ri.id}
              type="button"
              onClick={() => setInitiativeId(ri.id)}
              className="focus:outline-none"
            >
              <Badge
                variant={initiativeId === ri.id ? 'default' : 'outline'}
                className="cursor-pointer text-xs hover:bg-zinc-700 transition"
              >
                {ri.clientName ? `[${ri.clientName}] ` : ''}
                {ri.name}
              </Badge>
            </button>
          ))}
        </div>
      )}

      <FormSubmit
        action={createTimeEntry}
        onSuccess={() => {
          router.refresh();
          setInitiativeId('');
          setKind('project');
        }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
      >
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-zinc-500">Fecha</Label>
          <Input type="date" name="date" defaultValue={todayStr} required />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-zinc-500">Tipo</Label>
          <select
            name="kind"
            required
            value={kind}
            onChange={(e) => setKind(e.target.value as 'project' | 'support')}
            className={selectCls}
          >
            <option value="project">Proyecto</option>
            <option value="support">Soporte</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <Label className="text-xs text-zinc-500">
            Iniciativa <span className="text-red-400">*</span>
          </Label>
          <InitiativeCombobox
            initiatives={initiatives}
            value={initiativeId}
            onChange={setInitiativeId}
            required
            name="initiativeId"
            assignedIds={assignedIds}
          />
        </div>

        {/* Support contract stats widget */}
        {supportStats && (
          supportStats.contracted === null ? (
            <div className="sm:col-span-2 lg:col-span-3 rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-2 text-xs text-zinc-400">
              <p className="font-medium text-zinc-300">Bolsa de soporte</p>
              <p className="mt-0.5">Sin contrato definido · Usadas: <strong>{supportStats.used.toFixed(1)}h</strong></p>
            </div>
          ) : (
            <div className={`sm:col-span-2 lg:col-span-3 rounded-md border px-3 py-2 text-xs space-y-1 ${
              (supportStats.remaining ?? 0) < 10
                ? 'bg-red-950/40 border-red-800 text-red-300'
                : 'bg-zinc-800/60 border-zinc-700 text-zinc-300'
            }`}>
              <p className="font-medium">Bolsa de soporte</p>
              <div className="flex items-center gap-4">
                <span>Total: <strong>{supportStats.contracted.toFixed(1)}h</strong></span>
                <span>Usadas: <strong>{supportStats.used.toFixed(1)}h</strong></span>
                <span>Restantes: <strong>{supportStats.remaining!.toFixed(1)}h</strong></span>
              </div>
              {supportStats.contracted > 0 && (
                <div className="h-1.5 bg-zinc-700 rounded-full overflow-hidden mt-1">
                  <div
                    className={`h-full rounded-full transition-all ${
                      (supportStats.remaining ?? 0) < 10 ? 'bg-red-500' : 'bg-zinc-300'
                    }`}
                    style={{
                      width: `${Math.min(100, (supportStats.used / supportStats.contracted) * 100).toFixed(1)}%`,
                    }}
                  />
                </div>
              )}
              {(supportStats.remaining ?? 0) < 10 && (
                <p className="text-red-400 font-medium">⚠ Quedan menos de 10 horas en la bolsa</p>
              )}
            </div>
          )
        )}

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-zinc-500">Horas</Label>
          <Input
            type="number"
            name="hours"
            min="0.25"
            max="24"
            step="0.25"
            placeholder="8"
            required
          />
        </div>

        {kind === 'support' && (
          <>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-500">Etapa</Label>
              <select name="stageId" className={selectCls}>
                <option value="">—</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-500">Tipo actividad</Label>
              <select name="activityTypeId" className={selectCls}>
                <option value="">—</option>
                {activityTypes.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-500">
                Ticket ID <span className="text-red-400">*</span>
              </Label>
              <Input
                type="text"
                name="ticketId"
                placeholder="JIRA-123"
                maxLength={120}
                required
              />
            </div>
          </>
        )}

        {kind === 'project' && (
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-zinc-500">Ticket ID (opcional)</Label>
            <Input
              type="text"
              name="ticketId"
              placeholder="JIRA-123"
              maxLength={120}
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label className="text-xs text-zinc-500">Notas</Label>
          <Input
            type="text"
            name="notes"
            placeholder="Descripción breve…"
            maxLength={2000}
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
          <SubmitButton className="flex-1 sm:flex-none">Registrar</SubmitButton>
          <CopyYesterdayButton />
        </div>
      </FormSubmit>
    </div>
  );
}

// ─── Delete form ──────────────────────────────────────────────────────────────

interface DeleteTimeEntryButtonProps {
  entryId: string;
}

export function DeleteTimeEntryButton({ entryId }: DeleteTimeEntryButtonProps) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    try {
      const { deleteTimeEntry } = await import('@/actions/time-entries');
      const result = await deleteTimeEntry(entryId);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Entrada eliminada');
        router.refresh();
      }
    } catch {
      toast.error('Error al eliminar');
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      className="inline-flex items-center justify-center rounded-md text-xs font-medium h-9 px-3 bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 disabled:pointer-events-none"
    >
      {pending ? 'Eliminando…' : 'Eliminar'}
    </button>
  );
}
