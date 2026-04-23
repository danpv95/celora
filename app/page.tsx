import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getSession } from '@/lib/auth/session';
import { isDevBypassAllowed } from '@/lib/auth/dev-bypass';

export default async function Home() {
  const session = await getSession();
  const devAllowed = isDevBypassAllowed();

  const primaryHref = session
    ? session.role === 'platform_admin'
      ? '/platform'
      : '/hoy'
    : '/login';
  const primaryLabel = session ? 'Ir a la app' : 'Iniciar sesión';

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="max-w-5xl mx-auto px-6 py-16 sm:py-24">
        <nav className="flex items-center justify-between mb-16">
          <span className="text-sm font-semibold tracking-tight">Celora</span>
          <div className="flex items-center gap-2 text-sm">
            {session ? (
              <Link
                href={primaryHref}
                className="px-3 py-1.5 rounded border border-zinc-800 hover:border-zinc-600 transition"
              >
                {session.user.name}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3 py-1.5 text-zinc-400 hover:text-zinc-100 transition"
                >
                  Entrar
                </Link>
                <Link
                  href="/register"
                  className="px-3 py-1.5 rounded border border-zinc-800 hover:border-zinc-600 transition"
                >
                  Crear cuenta
                </Link>
              </>
            )}
          </div>
        </nav>

        <section className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.18em] text-zinc-500 mb-4">
            Consultoría Envision Latam
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.05]">
            Registra horas.
            <br />
            <span className="text-zinc-400">Aprueba novedades.</span>
            <br />
            Sin fricción.
          </h1>
          <p className="mt-6 text-lg text-zinc-400 leading-relaxed">
            Tool interna para que el equipo de consultores cargue sus horas,
            lead y owner aprueben, y platform visualice el portafolio completo.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link
              href={primaryHref}
              className="px-5 py-2.5 rounded-md bg-zinc-100 text-zinc-950 text-sm font-medium hover:bg-white transition"
            >
              <span className="inline-flex items-center gap-1">
                {primaryLabel}
                <ChevronRight className="h-4 w-4" />
              </span>
            </Link>
            {!session && (
              <Link
                href="/register"
                className="px-5 py-2.5 rounded-md border border-zinc-800 text-sm text-zinc-100 hover:border-zinc-600 transition"
              >
                Crear cuenta
              </Link>
            )}
            {devAllowed && !session && (
              <Link
                href="/dev/login"
                className="inline-flex items-center gap-1 px-5 py-2.5 text-sm text-zinc-500 hover:text-zinc-300 transition"
              >
                Dev bypass
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </section>

        <section className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Feature
            title="Horas y novedades"
            body="Registro mensual simple. Proyecto o soporte. Vacaciones, permisos, capacitación."
          />
          <Feature
            title="Aprobaciones"
            body="Owner y lead revisan. Notificaciones in-app cuando se aprueba o rechaza."
          />
          <Feature
            title="Export XLSX"
            body="Formato Envision listo para reporte mensual. Sin reformatear."
          />
        </section>

        <footer className="mt-20 pt-6 border-t border-zinc-900 text-xs text-zinc-600">
          © {new Date().getFullYear()} CHESTECH · Celora v1
        </footer>
      </div>
    </main>
  );
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-md border border-zinc-900 bg-zinc-950 p-4">
      <h3 className="text-sm font-medium text-zinc-100">{title}</h3>
      <p className="mt-1.5 text-sm text-zinc-500 leading-relaxed">{body}</p>
    </div>
  );
}
