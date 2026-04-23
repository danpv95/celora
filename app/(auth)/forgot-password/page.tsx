'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { forgotPassword } from '@/actions/auth';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@/lib/validations/auth';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) });

  async function onSubmit(data: ForgotPasswordInput) {
    const fd = new FormData();
    fd.set('email', data.email);
    await forgotPassword(fd);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <Card className="border-zinc-800 bg-zinc-900">
        <CardHeader className="pb-4">
          <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase mb-1">
            Celora
          </p>
          <CardTitle className="text-zinc-100">Revisa tu email</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-zinc-400">
            Si el email está registrado, recibirás un enlace para restablecer tu contraseña.
          </p>
          <Link
            href="/login"
            className="text-sm text-zinc-200 font-medium hover:text-white transition-colors"
          >
            ← Volver al inicio de sesión
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader className="pb-4">
        <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase mb-1">
          Celora
        </p>
        <CardTitle className="text-zinc-100">Olvidé mi contraseña</CardTitle>
        <CardDescription className="text-zinc-400">
          Te enviaremos un enlace para restablecer tu contraseña
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-email" className="text-zinc-300">
              Email
            </Label>
            <Input
              id="forgot-email"
              {...register('email')}
              type="email"
              autoComplete="email"
              className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-zinc-600"
            />
            {errors.email && (
              <p className="text-xs text-red-400">{errors.email.message}</p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Enviando...' : 'Enviar enlace de recuperación'}
          </Button>
        </form>

        <p className="text-sm text-center">
          <Link
            href="/login"
            className="text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            ← Volver al inicio de sesión
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
