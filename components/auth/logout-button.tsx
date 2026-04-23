import { logout } from '@/actions/logout';
import type { SessionSource } from '@/lib/auth/session';

export function LogoutButton({ source }: { source: SessionSource }) {
  return (
    <form action={logout.bind(null, source)}>
      <button
        type="submit"
        className="px-3 py-1.5 text-sm rounded border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900 transition"
      >
        Cerrar sesión
      </button>
    </form>
  );
}
