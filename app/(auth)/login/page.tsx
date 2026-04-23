'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { signInWithPassword, signInWithMagicLink } from '@/actions/auth';
import { signInSchema, type SignInInput } from '@/lib/validations/auth';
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
import { Separator } from '@/components/ui/separator';
import { Checkbox } from '@/components/ui/checkbox';
import { PasswordInput } from '@/components/auth/password-input';

export default function LoginPage() {
  const [magicSent, setMagicSent] = useState(false);
  const [serverError, setServerError] = useState('');
  const [magicError, setMagicError] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { rememberMe: true },
  });

  async function onSubmit(data: SignInInput) {
    setServerError('');
    const fd = new FormData();
    fd.set('email', data.email);
    fd.set('password', data.password);
    fd.set('rememberMe', String(rememberMe));
    const result = await signInWithPassword(fd);
    if (result?.error) setServerError(result.error);
  }

  async function handleMagicLink() {
    setMagicError('');
    const email = getValues('email');
    if (!email) { setMagicError('Ingresa tu email primero'); return; }
    const fd = new FormData();
    fd.set('email', email);
    const result = await signInWithMagicLink(fd);
    if (result?.error) setMagicError(result.error);
    else setMagicSent(true);
  }

  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader className="pb-4">
        <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase mb-1">
          Celora
        </p>
        <CardTitle className="text-zinc-100">Ingresar</CardTitle>
        <CardDescription className="text-zinc-400">
          Bienvenido de vuelta a Celora
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {magicSent && (
          <p className="text-sm text-green-400 bg-green-950/40 border border-green-900 rounded px-3 py-2">
            Enlace mágico enviado. Revisa tu email.
          </p>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email" className="text-zinc-300">
              Email
            </Label>
            <Input
              id="login-email"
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
            autoComplete="current-password"
            error={errors.password?.message}
          />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Checkbox
                id="remember-me"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked === true)}
                className="border-zinc-600 data-[state=checked]:bg-zinc-100 data-[state=checked]:text-zinc-900"
              />
              <Label htmlFor="remember-me" className="text-sm text-zinc-400 cursor-pointer">
                Recuérdame
              </Label>
            </div>
            <Link
              href="/forgot-password"
              className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              Olvidé mi contraseña
            </Link>
          </div>

          {serverError && (
            <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded px-3 py-2">
              {serverError}
            </p>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Ingresando...' : 'Ingresar'}
          </Button>
        </form>

        <div className="space-y-3">
          <Separator className="bg-zinc-800" />
          {magicError && (
            <p className="text-xs text-red-400">{magicError}</p>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={handleMagicLink}
            className="w-full border-zinc-700 bg-transparent text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
          >
            Enviar enlace mágico
          </Button>
        </div>

        <p className="text-sm text-center text-zinc-500">
          ¿No tienes cuenta?{' '}
          <Link href="/register" className="text-zinc-200 font-medium hover:text-white transition-colors">
            Crear cuenta
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
