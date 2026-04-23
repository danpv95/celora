'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { signUp } from '@/actions/auth';
import { signUpSchema, type SignUpInput } from '@/lib/validations/auth';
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
import { PasswordInput } from '@/components/auth/password-input';

export default function RegisterPage() {
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema) });

  async function onSubmit(data: SignUpInput) {
    setServerError('');
    const fd = new FormData();
    fd.set('email', data.email);
    fd.set('name', data.name);
    fd.set('password', data.password);
    const result = await signUp(fd);
    if (result?.error) setServerError(result.error);
  }

  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader className="pb-4">
        <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase mb-1">
          Celora
        </p>
        <CardTitle className="text-zinc-100">Crear cuenta</CardTitle>
        <CardDescription className="text-zinc-400">
          Únete al equipo en Celora
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="register-name" className="text-zinc-300">
              Nombre completo
            </Label>
            <Input
              id="register-name"
              {...register('name')}
              type="text"
              autoComplete="name"
              className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-zinc-600"
            />
            {errors.name && (
              <p className="text-xs text-red-400">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-email" className="text-zinc-300">
              Email corporativo
            </Label>
            <Input
              id="register-email"
              {...register('email')}
              type="email"
              autoComplete="email"
              className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-zinc-600"
            />
            {errors.email && (
              <p className="text-xs text-red-400">{errors.email.message}</p>
            )}
          </div>

          <PasswordInput
            {...register('password')}
            name="password"
            label="Contraseña"
            autoComplete="new-password"
            error={errors.password?.message}
            hint="Mínimo 8 caracteres + 1 dígito"
          />

          {serverError && (
            <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded px-3 py-2">
              {serverError}
            </p>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Creando cuenta...' : 'Crear cuenta'}
          </Button>
        </form>

        <p className="text-sm text-center text-zinc-500">
          ¿Ya tienes cuenta?{' '}
          <Link href="/login" className="text-zinc-200 font-medium hover:text-white transition-colors">
            Ingresar
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
