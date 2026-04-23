'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSubmit, SubmitButton } from '@/components/forms/form-submit';
import { adminInviteUser } from '@/actions/auth';

const selectCls =
  'w-full px-3 py-2 text-sm bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500';

export function InviteUserForm() {
  const router = useRouter();

  return (
    <FormSubmit
      action={adminInviteUser}
      onSuccess={() => {
        router.refresh();
      }}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
    >
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-zinc-500">Email</Label>
        <Input type="email" name="email" placeholder="usuario@empresa.com" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-zinc-500">Nombre</Label>
        <Input type="text" name="name" placeholder="Nombre completo" required maxLength={120} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-zinc-500">Rol</Label>
        <select name="role" required className={selectCls}>
          <option value="consultor">Consultor</option>
          <option value="lead">Lead</option>
          <option value="owner">Owner</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-zinc-500">¿Registra proyectos?</Label>
        <select name="canProjects" className={selectCls}>
          <option value="true">Sí</option>
          <option value="false">No</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-zinc-500">¿Registra soporte?</Label>
        <select name="canSupport" className={selectCls}>
          <option value="false">No</option>
          <option value="true">Sí</option>
        </select>
      </div>
      <div className="flex items-end">
        <SubmitButton className="w-full" pendingText="Enviando…">
          Enviar invitación
        </SubmitButton>
      </div>
    </FormSubmit>
  );
}
