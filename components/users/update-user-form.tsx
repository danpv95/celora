'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormSubmit, SubmitButton } from '@/components/forms/form-submit';
import { adminUpdateUser } from '@/actions/users';
import type { User } from '@/db/schema';

const selectCls =
  'px-2 py-1 text-xs bg-zinc-800 border border-zinc-700 rounded text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-500';

interface UpdateUserFormProps {
  user: User;
  leads: Pick<User, 'id' | 'name'>[];
}

export function UpdateUserForm({ user, leads }: UpdateUserFormProps) {
  const router = useRouter();

  async function action(formData: FormData) {
    const leadIdRaw = formData.get('leadId') as string;
    const input = {
      userId: formData.get('userId') as string,
      role: formData.get('role') as 'owner' | 'lead' | 'consultor',
      canRegisterProjects: formData.get('canRegisterProjects') === 'true',
      canRegisterSupport: formData.get('canRegisterSupport') === 'true',
      leadId: leadIdRaw === '' ? null : leadIdRaw,
    };
    return adminUpdateUser(input);
  }

  return (
    <FormSubmit
      action={action}
      onSuccess={() => {
        router.refresh();
      }}
      className="flex gap-1 items-center flex-wrap"
    >
      <input type="hidden" name="userId" value={user.id} />

      <select name="role" defaultValue={user.role} className={`w-28 ${selectCls}`}>
        <option value="consultor">Consultor</option>
        <option value="lead">Lead</option>
        <option value="owner">Owner</option>
      </select>

      <select name="leadId" defaultValue={user.leadId ?? ''} className={`w-32 ${selectCls}`}>
        <option value="">Sin lead</option>
        {leads.map((l) => (
          <option key={l.id} value={l.id}>{l.name}</option>
        ))}
      </select>

      <select name="canRegisterProjects" defaultValue={user.canRegisterProjects ? 'true' : 'false'} className={`w-20 ${selectCls}`}>
        <option value="true">Proj ✓</option>
        <option value="false">Proj ✗</option>
      </select>

      <select name="canRegisterSupport" defaultValue={user.canRegisterSupport ? 'true' : 'false'} className={`w-24 ${selectCls}`}>
        <option value="true">Soporte ✓</option>
        <option value="false">Soporte ✗</option>
      </select>

      <SubmitButton size="sm" className="text-xs shrink-0">Guardar</SubmitButton>
    </FormSubmit>
  );
}
