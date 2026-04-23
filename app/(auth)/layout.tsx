import Link from 'next/link';
import { ChevronLeft, Zap } from 'lucide-react';
import { isDevBypassAllowed } from '@/lib/auth/dev-bypass';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const devAllowed = isDevBypassAllowed();

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950">
      <header className="border-b border-zinc-800 bg-zinc-900">
        <div className="max-w-5xl mx-auto px-4 h-12 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Inicio</span>
          </Link>
          {devAllowed && (
            <Link
              href="/dev/login"
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-amber-400 bg-amber-500/20 border border-amber-900 rounded-md hover:bg-amber-500/30 transition-colors"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Dev bypass</span>
            </Link>
          )}
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
