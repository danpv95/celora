'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { approveTimeEntry, rejectTimeEntry } from '@/actions/time-entries';
import { approveNovelty, rejectNovelty } from '@/actions/novelties';

// ─── Time entry approval ──────────────────────────────────────────────────────

interface TimeEntryApprovalButtonsProps {
  entryId: string;
}

export function TimeEntryApprovalButtons({ entryId }: TimeEntryApprovalButtonsProps) {
  const router = useRouter();
  const [rejectionReason, setRejectionReason] = React.useState('');
  const [approving, setApproving] = React.useState(false);
  const [rejecting, setRejecting] = React.useState(false);

  async function handleApprove() {
    if (approving) return;
    setApproving(true);
    try {
      const result = await approveTimeEntry({ id: entryId });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Entrada aprobada');
        router.refresh();
      }
    } catch {
      toast.error('Error al aprobar');
    } finally {
      setApproving(false);
    }
  }

  async function handleReject() {
    if (rejecting) return;
    setRejecting(true);
    try {
      const result = await rejectTimeEntry({ id: entryId, rejectionReason: rejectionReason || null });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Entrada rechazada');
        router.refresh();
      }
    } catch {
      toast.error('Error al rechazar');
    } finally {
      setRejecting(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Button
        type="button"
        size="sm"
        className="text-xs w-full bg-green-950/50 border border-green-800 text-green-300 hover:bg-green-900/60"
        onClick={handleApprove}
        disabled={approving || rejecting}
      >
        {approving ? 'Aprobando…' : 'Aprobar'}
      </Button>
      <div className="flex gap-1">
        <Input
          type="text"
          placeholder="Motivo rechazo…"
          className="h-8 text-xs flex-1"
          maxLength={500}
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
          disabled={approving || rejecting}
        />
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="text-xs shrink-0"
          onClick={handleReject}
          disabled={approving || rejecting}
        >
          {rejecting ? 'Rechazando…' : 'Rechazar'}
        </Button>
      </div>
    </div>
  );
}

// ─── Novelty approval ─────────────────────────────────────────────────────────

interface NoveltyApprovalButtonsProps {
  noveltyId: string;
}

export function NoveltyApprovalButtons({ noveltyId }: NoveltyApprovalButtonsProps) {
  const router = useRouter();
  const [rejectionReason, setRejectionReason] = React.useState('');
  const [approving, setApproving] = React.useState(false);
  const [rejecting, setRejecting] = React.useState(false);

  async function handleApprove() {
    if (approving) return;
    setApproving(true);
    try {
      const result = await approveNovelty({ id: noveltyId });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Novedad aprobada');
        router.refresh();
      }
    } catch {
      toast.error('Error al aprobar');
    } finally {
      setApproving(false);
    }
  }

  async function handleReject() {
    if (rejecting) return;
    setRejecting(true);
    try {
      const result = await rejectNovelty({ id: noveltyId, rejectionReason: rejectionReason || null });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success('Novedad rechazada');
        router.refresh();
      }
    } catch {
      toast.error('Error al rechazar');
    } finally {
      setRejecting(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Button
        type="button"
        size="sm"
        className="text-xs w-full bg-green-950/50 border border-green-800 text-green-300 hover:bg-green-900/60"
        onClick={handleApprove}
        disabled={approving || rejecting}
      >
        {approving ? 'Aprobando…' : 'Aprobar'}
      </Button>
      <div className="flex gap-1">
        <Input
          type="text"
          placeholder="Motivo rechazo…"
          className="h-8 text-xs flex-1"
          maxLength={500}
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
          disabled={approving || rejecting}
        />
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="text-xs shrink-0"
          onClick={handleReject}
          disabled={approving || rejecting}
        >
          {rejecting ? 'Rechazando…' : 'Rechazar'}
        </Button>
      </div>
    </div>
  );
}
