'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { getYesterdayEntries, duplicateTimeEntry } from '@/actions/time-entries';
import type { YesterdayEntry } from '@/actions/time-entries';

export function CopyYesterdayButton() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [entries, setEntries] = React.useState<YesterdayEntry[]>([]);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [creating, setCreating] = React.useState(false);
  const [progress, setProgress] = React.useState<{ done: number; total: number } | null>(null);

  async function handleOpen() {
    setLoading(true);
    setOpen(true);
    try {
      const result = await getYesterdayEntries();
      if (result.error) {
        toast.error(result.error);
        setOpen(false);
        return;
      }
      const data = result.data ?? [];
      if (data.length === 0) {
        toast.info('No hay entradas del día anterior para copiar');
        setOpen(false);
        return;
      }
      setEntries(data);
      setSelected(new Set(data.map((e) => e.id)));
    } catch {
      toast.error('Error al cargar entradas del día anterior');
      setOpen(false);
    } finally {
      setLoading(false);
    }
  }

  function toggleEntry(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleCreate() {
    const toCreate = entries.filter((e) => selected.has(e.id));
    if (toCreate.length === 0) {
      toast.error('Selecciona al menos una entrada');
      return;
    }

    setCreating(true);
    setProgress({ done: 0, total: toCreate.length });

    let successCount = 0;
    const today = new Date().toISOString().split('T')[0];

    for (let i = 0; i < toCreate.length; i++) {
      const entry = toCreate[i];
      const result = await duplicateTimeEntry(entry.id, { date: today });
      if (result.error) {
        toast.error(`Error copiando entrada: ${result.error}`);
      } else {
        successCount++;
      }
      setProgress({ done: i + 1, total: toCreate.length });
    }

    setCreating(false);
    setProgress(null);

    if (successCount > 0) {
      toast.success(
        successCount === 1
          ? '1 entrada copiada'
          : `${successCount} entradas copiadas`,
      );
      router.refresh();
    }

    setOpen(false);
    setEntries([]);
    setSelected(new Set());
  }

  const selectedCount = selected.size;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleOpen}
        disabled={loading}
        className="gap-2"
        data-tour="copy-yesterday"
      >
        <Copy className="h-4 w-4" />
        {loading ? 'Cargando…' : 'Copiar de ayer'}
      </Button>

      <Dialog open={open} onOpenChange={(v) => !creating && setOpen(v)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Copiar entradas del día anterior</DialogTitle>
          </DialogHeader>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {entries.map((entry) => {
              const label = [
                entry.clientName && `[${entry.clientName}]`,
                entry.initiativeName,
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 rounded-md border border-zinc-700 p-3 hover:bg-zinc-800/50 transition"
                >
                  <Checkbox
                    id={entry.id}
                    checked={selected.has(entry.id)}
                    onCheckedChange={() => toggleEntry(entry.id)}
                    disabled={creating}
                    className="mt-0.5"
                  />
                  <Label htmlFor={entry.id} className="flex-1 cursor-pointer space-y-0.5">
                    <div className="text-sm font-medium leading-tight">{label}</div>
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span>{Number(entry.hours).toFixed(2)}h</span>
                      <Badge variant="outline" className="text-xs px-1 py-0">
                        {entry.kind === 'project' ? 'Proyecto' : 'Soporte'}
                      </Badge>
                      {entry.ticketId && <span>{entry.ticketId}</span>}
                    </div>
                    {entry.notes && (
                      <div className="text-xs text-zinc-500 truncate">{entry.notes}</div>
                    )}
                  </Label>
                </div>
              );
            })}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={creating}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleCreate}
              disabled={creating || selectedCount === 0}
            >
              {creating && progress
                ? `Creando ${progress.done} de ${progress.total}…`
                : `Crear ${selectedCount} entrada${selectedCount !== 1 ? 's' : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
