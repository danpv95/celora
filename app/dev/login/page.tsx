import { notFound } from 'next/navigation';
import { isDevBypassAllowed, type DevBypassRole } from '@/lib/auth/dev-bypass';
import { setDevSession } from '@/actions/dev-bypass';

const ROLES: Array<{ role: DevBypassRole; label: string; hint: string }> = [
  { role: 'owner', label: 'Owner', hint: 'owner@dev.local · Envision' },
  { role: 'lead', label: 'Lead', hint: 'lead@dev.local · Envision' },
  { role: 'consultor', label: 'Consultor', hint: 'consultor@dev.local · Envision' },
  { role: 'platform_admin', label: 'Platform Admin', hint: 'platform@dev.local · CHESTECH' },
];

export default function DevLoginPage() {
  if (!isDevBypassAllowed()) notFound();

  return (
    <main className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-100 p-6">
      <div className="w-full max-w-md space-y-6">
        <header className="space-y-1">
          <h1 className="text-xl font-semibold">Dev bypass</h1>
          <p className="text-sm text-zinc-400">
            Session local sin Supabase. Solo dev + preview Vercel.
          </p>
        </header>

        <div className="grid gap-2">
          {ROLES.map(({ role, label, hint }) => (
            <form key={role} action={setDevSession.bind(null, role)}>
              <button
                type="submit"
                className="w-full text-left px-4 py-3 rounded-md border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900 transition"
              >
                <div className="font-medium">{label}</div>
                <div className="text-xs text-zinc-500">{hint}</div>
              </button>
            </form>
          ))}
        </div>

        <footer className="text-xs text-zinc-500">
          Cookie <code>celora_dev_bypass</code> · expira 8h · HMAC SHA-256.
        </footer>
      </div>
    </main>
  );
}
