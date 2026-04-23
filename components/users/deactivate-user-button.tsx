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
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { deactivateUser } from '@/actions/users';

interface DeactivateUserButtonProps {
  userId: string;
  userName: string;
}

export function DeactivateUserButton({ userId, userName }: DeactivateUserButtonProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  async function handleConfirm() {
    if (pending) return;
    setPending(true);
    try {
      const result = await deactivateUser({ userId });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(`${userName} desactivado`);
        setOpen(false);
        router.refresh();
      }
    } catch {
      toast.error('Error al desactivar usuario');
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm" className="text-xs">
          Desactivar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm bg-zinc-900 border-zinc-800 text-zinc-100">
        <DialogHeader>
          <DialogTitle className="text-base">Confirmar desactivación</DialogTitle>
          <DialogDescription className="text-zinc-400">
            Esta acción desactivará a <strong className="text-zinc-200">{userName}</strong> del sistema. El usuario no podrá iniciar sesión.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpen(false)}
            disabled={pending}
          >
            Cancelar
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleConfirm}
            disabled={pending}
          >
            {pending ? 'Desactivando…' : 'Desactivar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
