'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { FormSubmit, SubmitButton } from '@/components/forms/form-submit';
import { createNovelty, deleteNovelty } from '@/actions/novelties';

const NOVELTY_LABELS: Record<string, string> = {
  vacation: 'Vacaciones',
  sick_leave: 'Licencia médica',
  permit: 'Permiso',
  holiday: 'Festivo',
  training: 'Capacitación',
};

const selectCls =
  'w-full px-3 py-2 text-sm bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500';

export function NoveltyCreateForm() {
  const router = useRouter();

  return (
    <FormSubmit
      action={createNovelty}
      onSuccess={() => router.refresh()}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
    >
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-zinc-500">Tipo</Label>
        <select name="type" required className={selectCls}>
          {Object.entries(NOVELTY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-zinc-500">Fecha inicio</Label>
        <Input type="date" name="startDate" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-zinc-500">Fecha fin</Label>
        <Input type="date" name="endDate" required />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label className="text-xs text-zinc-500">Notas</Label>
        <Input type="text" name="notes" placeholder="Observaciones…" maxLength={2000} />
      </div>
      <div className="flex items-end">
        <SubmitButton className="w-full">Registrar</SubmitButton>
      </div>
    </FormSubmit>
  );
}

// ─── Delete button ────────────────────────────────────────────────────────────

interface DeleteNoveltyButtonProps {
  noveltyId: string;
}

export function DeleteNoveltyButton({ noveltyId }: DeleteNoveltyButtonProps) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    try {
      const result = await deleteNovelty(noveltyId);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Novedad eliminada');
        router.refresh();
      }
    } catch {
      toast.error('Error al eliminar');
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="destructive"
      size="sm"
      className="text-xs"
      onClick={handleClick}
      disabled={pending}
    >
      {pending ? 'Eliminando…' : 'Eliminar'}
    </Button>
  );
}
