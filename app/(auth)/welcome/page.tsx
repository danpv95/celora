'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, UserCheck } from 'lucide-react';
import { signOut, checkSelfActiveStatus } from '@/actions/auth';
import { listNotifications } from '@/actions/notifications';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function WelcomePage() {
  const router = useRouter();

  // Polling: check active status every 10s
  useEffect(() => {
    const interval = setInterval(async () => {
      const result = await checkSelfActiveStatus();
      if (result.active) {
        clearInterval(interval);
        router.push('/hoy');
      }
    }, 10_000);

    return () => clearInterval(interval);
  }, [router]);

  // Polling: fast redirect when account_activated notification arrives (every 10s)
  useEffect(() => {
    const interval = setInterval(async () => {
      const result = await listNotifications({ onlyUnread: true, limit: 50 });
      const activated = result.data?.some((n) => n.type === 'account_activated');
      if (activated) {
        clearInterval(interval);
        router.push('/hoy');
      }
    }, 10_000);

    return () => clearInterval(interval);
  }, [router]);

  async function handleSignOut() {
    await signOut();
  }

  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader className="pb-4 text-center items-center">
        <div className="mb-4 flex items-center justify-center w-16 h-16 rounded-full bg-zinc-800 border border-zinc-700">
          <UserCheck className="h-8 w-8 text-zinc-400" />
        </div>
        <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase mb-1">
          Celora
        </p>
        <CardTitle className="text-zinc-100">Cuenta pendiente de activación</CardTitle>
        <CardDescription className="text-zinc-400">
          Un owner debe activar tu cuenta. Esta página se actualiza automáticamente.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6 text-center">
        <div className="flex items-center justify-center gap-2 text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
          <span className="text-sm">Verificando...</span>
        </div>

        <Button
          type="button"
          variant="ghost"
          onClick={handleSignOut}
          className="text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
        >
          Cerrar sesión
        </Button>
      </CardContent>
    </Card>
  );
}
