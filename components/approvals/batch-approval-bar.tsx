'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { CheckCircle, XCircle, Trash2 } from 'lucide-react';

interface BatchApprovalBarProps {
  selectedIds: Set<string>;
  onClearSelection: () => void;
  onApprove: (ids: string[]) => Promise<{ error?: string; success?: true; data?: { processed: number; errors: Array<{ id: string; error: string }> } }>;
  onReject: (items: Array<{ id: string; reason: string }>) => Promise<{ error?: string; success?: true; data?: { processed: number; errors: Array<{ id: string; error: string }> } }>;
  /** Optional labels for each selected ID — used to show entry info in the per-entry reject dialog */
  entryLabels?: Map<string, string>;
}

export function BatchApprovalBar({
  selectedIds,
  onClearSelection,
  onApprove,
  onReject,
  entryLabels,
}: BatchApprovalBarProps) {
  const router = useRouter();
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [commonReason, setCommonReason] = React.useState('');
  // Per-entry reasons: keyed by ID
  const [perEntryReasons, setPerEntryReasons] = React.useState<Map<string, string>>(new Map());
  const [approving, setApproving] = React.useState(false);
  const [rejecting, setRejecting] = React.useState(false);

  const count = selectedIds.size;
  if (count === 0) return null;

  const selectedArray = Array.from(selectedIds);

  function openRejectDialog() {
    // Initialize per-entry reasons from current common reason (empty)
    const initial = new Map<string, string>();
    for (const id of selectedArray) {
      initial.set(id, '');
    }
    setPerEntryReasons(initial);
    setCommonReason('');
    setRejectOpen(true);
  }

  function applyCommonReason(reason: string) {
    setCommonReason(reason);
    setPerEntryReasons((prev) => {
      const next = new Map(prev);
      for (const id of selectedArray) {
        next.set(id, reason);
      }
      return next;
    });
  }

  function setEntryReason(id: string, reason: string) {
    setPerEntryReasons((prev) => {
      const next = new Map(prev);
      next.set(id, reason);
      return next;
    });
  }

  async function handleApprove() {
    if (approving) return;
    setApproving(true);
    try {
      const result = await onApprove(selectedArray);
      if (result.error) {
        toast.error(result.error);
      } else {
        const { processed, errors } = result.data ?? { processed: 0, errors: [] };
        toast.success(`${processed} entrada(s) aprobada(s)`);
        if (errors.length > 0) {
          toast.warning(`${errors.length} entrada(s) con errores`);
        }
        onClearSelection();
        router.refresh();
      }
    } catch {
      toast.error('Error al aprobar en lote');
    } finally {
      setApproving(false);
    }
  }

  async function handleRejectConfirm() {
    if (rejecting) return;
    setRejecting(true);
    try {
      const items = selectedArray.map((id) => ({
        id,
        reason: perEntryReasons.get(id) ?? '',
      }));
      const result = await onReject(items);
      if (result.error) {
        toast.error(result.error);
      } else {
        const { processed, errors } = result.data ?? { processed: 0, errors: [] };
        toast.success(`${processed} entrada(s) rechazada(s)`);
        if (errors.length > 0) {
          toast.warning(`${errors.length} entrada(s) con errores`);
        }
        setRejectOpen(false);
        setCommonReason('');
        setPerEntryReasons(new Map());
        onClearSelection();
        router.refresh();
      }
    } catch {
      toast.error('Error al rechazar en lote');
    } finally {
      setRejecting(false);
    }
  }

  return (
    <>
      <div className="sticky top-0 z-20 flex items-center justify-between gap-3 rounded-md border border-zinc-700 bg-zinc-900/95 backdrop-blur px-4 py-2.5 shadow-lg">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClearSelection}
            className="text-zinc-500 hover:text-zinc-300 transition"
            aria-label="Limpiar selección"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <span className="text-sm font-medium text-zinc-200">
            {count} {count === 1 ? 'seleccionado' : 'seleccionados'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleApprove}
            disabled={approving || rejecting}
            className="gap-1.5 bg-green-950/60 border border-green-800 text-green-300 hover:bg-green-900/70 text-xs"
          >
            <CheckCircle className="h-3.5 w-3.5" />
            {approving ? 'Aprobando…' : 'Aprobar todo'}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={openRejectDialog}
            disabled={approving || rejecting}
            className="gap-1.5 text-xs"
          >
            <XCircle className="h-3.5 w-3.5" />
            Rechazar {count} {count === 1 ? 'seleccionado' : 'seleccionados'}
          </Button>
        </div>
      </div>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="max-w-lg bg-zinc-900 border-zinc-800 text-zinc-100 max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base">
              Rechazar {count} {count === 1 ? 'entrada' : 'entradas'}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {/* Common reason — propagates to all entries */}
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">
                Motivo común (aplica a todas — editable por entrada)
              </Label>
              <Input
                placeholder="Motivo de rechazo general…"
                value={commonReason}
                onChange={(e) => applyCommonReason(e.target.value)}
                maxLength={500}
                disabled={rejecting}
                autoFocus
                className="bg-zinc-800 border-zinc-700 text-zinc-100"
              />
            </div>

            {/* Per-entry textareas */}
            <div className="space-y-3">
              {selectedArray.map((id, idx) => {
                const label = entryLabels?.get(id) ?? `Entrada ${idx + 1}`;
                return (
                  <div key={id} className="space-y-1">
                    <Label className="text-xs text-zinc-500 truncate block">{label}</Label>
                    <Textarea
                      placeholder="Motivo específico…"
                      value={perEntryReasons.get(id) ?? ''}
                      onChange={(e) => setEntryReason(id, e.target.value)}
                      maxLength={500}
                      disabled={rejecting}
                      rows={2}
                      className="text-xs bg-zinc-800 border-zinc-700 text-zinc-100 resize-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2 border-t border-zinc-800 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRejectOpen(false)}
              disabled={rejecting}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleRejectConfirm}
              disabled={rejecting}
            >
              {rejecting ? 'Rechazando…' : 'Confirmar rechazo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
