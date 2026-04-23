'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FormSubmit, SubmitButton } from '@/components/forms/form-submit';
import { InitiativeCombobox } from '@/components/forms/initiative-combobox';
import { updateTimeEntry, requestTimeEntryReview } from '@/actions/time-entries';
import type { TimeEntry } from '@/db/schema';
import type { InitiativeOption } from '@/components/forms/initiative-combobox';

const selectCls =
  'w-full px-3 py-2 text-sm bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500 disabled:opacity-50';

const COPY_PREFS_KEY = 'celora_edit_copy_prefs';

interface CopyPrefs {
  date: boolean;
  kind: boolean;
  initiativeId: boolean;
  hours: boolean;
  ticketId: boolean;
  stageId: boolean;
  activityTypeId: boolean;
  notes: boolean;
}

const DEFAULT_COPY_PREFS: CopyPrefs = {
  date: true,
  kind: true,
  initiativeId: true,
  hours: true,
  ticketId: true,
  stageId: true,
  activityTypeId: true,
  notes: true,
};

function loadCopyPrefs(): CopyPrefs {
  try {
    const raw = localStorage.getItem(COPY_PREFS_KEY);
    if (!raw) return { ...DEFAULT_COPY_PREFS };
    return { ...DEFAULT_COPY_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_COPY_PREFS };
  }
}

function saveCopyPrefs(prefs: CopyPrefs): void {
  try {
    localStorage.setItem(COPY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // swallow
  }
}

interface Stage {
  id: string;
  name: string;
}

interface ActivityType {
  id: string;
  name: string;
}

interface EditTimeEntryDialogProps {
  entry: TimeEntry;
  initiatives: InitiativeOption[];
  stages: Stage[];
  activityTypes: ActivityType[];
  trigger: React.ReactNode;
}

export function EditTimeEntryDialog({
  entry,
  initiatives,
  stages,
  activityTypes,
  trigger,
}: EditTimeEntryDialogProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [initiativeId, setInitiativeId] = React.useState(entry.initiativeId);
  const [kind, setKind] = React.useState<'project' | 'support'>(entry.kind);
  const [reviewReason, setReviewReason] = React.useState('');
  const [reviewPending, setReviewPending] = React.useState(false);
  const [reviewSent, setReviewSent] = React.useState(false);
  const [copyPrefs, setCopyPrefs] = React.useState<CopyPrefs>(DEFAULT_COPY_PREFS);

  // Load prefs from localStorage when dialog opens
  React.useEffect(() => {
    if (open) {
      setCopyPrefs(loadCopyPrefs());
    }
  }, [open]);

  function toggleCopyPref(key: keyof CopyPrefs) {
    setCopyPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveCopyPrefs(next);
      return next;
    });
  }

  const isReviewed = entry.status !== 'pending';

  function handleSuccess() {
    toast.success('Entrada actualizada');
    setOpen(false);
    router.refresh();
  }

  async function handleRequestReview() {
    if (!reviewReason.trim()) {
      toast.error('Ingresa el motivo de la revisión');
      return;
    }
    setReviewPending(true);
    try {
      const result = await requestTimeEntryReview(entry.id, reviewReason);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Revisión solicitada al líder');
        setReviewSent(true);
        setReviewReason('');
      }
    } catch {
      toast.error('Error al solicitar revisión');
    } finally {
      setReviewPending(false);
    }
  }

  async function handleAction(formData: FormData) {
    const raw = Object.fromEntries(formData.entries());
    const input = {
      id: entry.id,
      date: copyPrefs.date ? (raw.date as string) || undefined : undefined,
      kind: copyPrefs.kind ? (raw.kind as 'project' | 'support') || undefined : undefined,
      initiativeId: copyPrefs.initiativeId ? initiativeId || undefined : undefined,
      stageId: copyPrefs.stageId ? (raw.stageId as string) || null : null,
      activityTypeId: copyPrefs.activityTypeId ? (raw.activityTypeId as string) || null : null,
      ticketId: copyPrefs.ticketId ? (raw.ticketId as string) || null : null,
      hours: copyPrefs.hours ? (raw.hours as string) || undefined : undefined,
      notes: copyPrefs.notes ? (raw.notes as string) || null : null,
    };
    return updateTimeEntry(input);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-xl bg-zinc-900 border-zinc-800 text-zinc-100">
        <DialogHeader>
          <DialogTitle className="text-base">Editar entrada</DialogTitle>
        </DialogHeader>

        {isReviewed && (
          <div className="rounded-md bg-amber-950/40 border border-amber-700 px-3 py-2 space-y-3">
            <p className="text-sm text-amber-300">
              Esta entrada ya fue{' '}
              <span className="font-semibold">{entry.status === 'approved' ? 'aprobada' : 'rechazada'}</span>.
              {entry.rejectionReason && (
                <span className="block text-xs text-amber-400 mt-0.5">Motivo: {entry.rejectionReason}</span>
              )}
            </p>

            {reviewSent ? (
              <p className="text-xs text-green-400">Revisión solicitada al líder.</p>
            ) : (
              <div className="space-y-2">
                <Label className="text-xs text-amber-300/80">Motivo para solicitar revisión</Label>
                <Textarea
                  value={reviewReason}
                  onChange={(e) => setReviewReason(e.target.value)}
                  placeholder="Explica por qué necesitas revisión…"
                  rows={2}
                  maxLength={500}
                  className="text-xs bg-zinc-800 border-zinc-700 text-zinc-100 resize-none"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={reviewPending}
                  onClick={handleRequestReview}
                  className="text-xs"
                >
                  {reviewPending ? 'Enviando…' : 'Solicitar revisión al líder'}
                </Button>
              </div>
            )}
          </div>
        )}

        <FormSubmit
          action={handleAction}
          onSuccess={handleSuccess}
          className="space-y-4"
        >
          <input type="hidden" name="id" value={entry.id} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-500">Fecha</Label>
              <Input
                type="date"
                name="date"
                defaultValue={entry.date}
                disabled={isReviewed}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-500">Tipo</Label>
              <select
                name="kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as 'project' | 'support')}
                className={selectCls}
                disabled={isReviewed}
                required
              >
                <option value="project">Proyecto</option>
                <option value="support">Soporte</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label className="text-xs text-zinc-500">
                Iniciativa <span className="text-red-400">*</span>
              </Label>
              {isReviewed ? (
                <div className="px-3 py-2 text-sm bg-zinc-800/50 border border-zinc-700 rounded-md text-zinc-400">
                  {initiatives.find((i) => i.id === initiativeId)?.name ?? initiativeId}
                </div>
              ) : (
                <InitiativeCombobox
                  initiatives={initiatives}
                  value={initiativeId}
                  onChange={setInitiativeId}
                  required
                  name="initiativeId"
                />
              )}
              {isReviewed && <input type="hidden" name="initiativeId" value={initiativeId} />}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-500">Horas</Label>
              <Input
                type="number"
                name="hours"
                min="0.25"
                max="24"
                step="0.25"
                defaultValue={entry.hours}
                disabled={isReviewed}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-500">Ticket ID</Label>
              <Input
                type="text"
                name="ticketId"
                defaultValue={entry.ticketId ?? ''}
                placeholder="JIRA-123"
                maxLength={120}
                disabled={isReviewed}
              />
            </div>

            {(kind === 'support') && (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-zinc-500">Etapa</Label>
                  <select
                    name="stageId"
                    defaultValue={entry.stageId ?? ''}
                    className={selectCls}
                    disabled={isReviewed}
                  >
                    <option value="">—</option>
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-zinc-500">Tipo actividad</Label>
                  <select
                    name="activityTypeId"
                    defaultValue={entry.activityTypeId ?? ''}
                    className={selectCls}
                    disabled={isReviewed}
                  >
                    <option value="">—</option>
                    {activityTypes.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label className="text-xs text-zinc-500">Notas</Label>
              <Input
                type="text"
                name="notes"
                defaultValue={entry.notes ?? ''}
                placeholder="Descripción breve…"
                maxLength={2000}
                disabled={isReviewed}
              />
            </div>
          </div>

          {!isReviewed && (
            <>
              {/* Copy field preferences */}
              <div className="border-t border-zinc-800 pt-3">
                <p className="text-xs text-zinc-500 mb-2">Campos a actualizar:</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {(
                    [
                      { key: 'date', label: 'Fecha' },
                      { key: 'kind', label: 'Tipo' },
                      { key: 'initiativeId', label: 'Iniciativa' },
                      { key: 'hours', label: 'Horas' },
                      { key: 'ticketId', label: 'Ticket ID' },
                      { key: 'stageId', label: 'Etapa' },
                      { key: 'activityTypeId', label: 'Tipo actividad' },
                      { key: 'notes', label: 'Notas' },
                    ] as { key: keyof CopyPrefs; label: string }[]
                  ).map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={copyPrefs[key]}
                        onChange={() => toggleCopyPref(key)}
                        className="h-3.5 w-3.5 rounded border-zinc-600 bg-zinc-800 accent-zinc-400 cursor-pointer"
                      />
                      <span className="text-xs text-zinc-400">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </Button>
                <SubmitButton size="sm">Guardar</SubmitButton>
              </div>
            </>
          )}

          {isReviewed && (
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Cerrar
              </Button>
            </div>
          )}
        </FormSubmit>
      </DialogContent>
    </Dialog>
  );
}
