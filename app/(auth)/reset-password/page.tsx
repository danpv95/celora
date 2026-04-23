'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { resetPassword } from '@/actions/auth';
import { resetPasswordSchema, type ResetPasswordInput } from '@/lib/validations/auth';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/auth/password-input';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const code = searchParams.get('code') ?? '';
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code },
  });

  async function onSubmit(data: ResetPasswordInput) {
    setServerError('');
    const fd = new FormData();
    fd.set('code', data.code);
    fd.set('newPassword', data.newPassword);
    const result = await resetPassword(fd);
    if (result?.error) {
      setServerError(result.error);
    } else {
      router.push('/login?reset=ok');
    }
  }

  if (!code) {
    return (
      <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded px-3 py-2">
        Enlace inválido. Solicita uno nuevo en "Olvidé mi contraseña".
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...register('code')} />

      <PasswordInput
        {...register('newPassword')}
        name="newPassword"
        label="Nueva contraseña"
        autoComplete="new-password"
        error={errors.newPassword?.message}
        hint="Mínimo 8 caracteres + 1 dígito"
      />

      {serverError && (
        <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded px-3 py-2">
          {serverError}
        </p>
      )}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Guardando...' : 'Actualizar contraseña'}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader className="pb-4">
        <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase mb-1">
          Celora
        </p>
        <CardTitle className="text-zinc-100">Restablecer contraseña</CardTitle>
        <CardDescription className="text-zinc-400">
          Elige una contraseña nueva para tu cuenta
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Suspense
          fallback={
            <p className="text-sm text-zinc-500">Cargando...</p>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </CardContent>
    </Card>
  );
}
