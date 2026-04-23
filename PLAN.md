# Celora v1 — Plan operacional

Tracking vivo. Actualizar al cerrar cada fase. Plan maestro externo: `/Users/danielpatinovargas/.claude/plans/synthetic-questing-quilt.md`.

---

## Stack confirmado

Next.js 16 · Drizzle ORM · Supabase (schema `celora`) · Tailwind 4 · pnpm · TS strict · Mono-app · Mono-tenant v1 (Envision Latam).

**Hosts destino:**
- `celora.vercel.app` — tenant (owner / lead / consultor)
- `admin-celora.vercel.app` — platform (platform_admin CHESTECH)

**NO aplica a Celora v1** (decisión 2026-04-22): Wompi/Stripe/MP billing, plans/subscriptions/billing_events, Horax integration, Turborepo, NestJS, PWA.

---

## Estado fases

| # | Fase | Status | Fecha | Nota |
|---|---|---|---|---|
| 0 | Rename v0 + scaffold Next 16 | ✅ | 2026-04-22 | `celora-v0` archivado. Next 16.2.4 corre OK |
| 1 | DB schema Drizzle + migración + seeds Excel | ✅ | 2026-04-22 | 12 tablas, seed 64 clientes, 414 iniciativas, 4 users dummy |
| 2 | RLS policies schema `celora` | ✅ | 2026-04-22 | 51 policies, 0 errores |
| 3 | Auth completo Supabase | ✅ | 2026-04-22 | 18 archivos, 9 server actions, 5 pages, proxy.ts Next.js 16 |
| 4 | Dev bypass + middleware host-based | ✅ | 2026-04-22 | HMAC cookie 8h, /dev/login 4 roles, proxy host detect + bypass skip, getSession unificado, root redirect, logout |
| 5 | Server actions CRUD + Zod | ✅ | 2026-04-22 | 11 archivos: 6 actions (time_entries, novelties, users, clients, initiatives, domains) + 6 validations Zod + audit + notifications helpers |
| 6 | Notifications in-app end-to-end | ✅ | 2026-04-22 | Bell component + list-item + 4 actions (list/count/mark/markAll) + types helpers. Polling 30s. Welcome redirect en account_activated. Integrado en ambos layouts post-audit |
| 7 | Pages funcionales UI mínima | ✅ | 2026-04-22 | 14 pages + 2 layouts + 5 UI components. Post-audit: bell-placeholder eliminado, bell real en layouts con initial props |
| 8 | UI pulida mobile-first | ✅ | 2026-04-23 | shadcn init zinc dark + 19 components + mobile hamburger Sheet + empty-state + page-header + loading skeletons + bell visibility fix + Toaster Sonner |
| 9 | Export XLSX formato Envision | ✅ | 2026-04-23 | Route `/api/export/xlsx` + builder + form. Scope por rol. Jefe/lider via assignments + entry override. 0 entries → XLSX headers-only |
| 10 | Polish final + docs | ⏳ | — | — |

---

## Lo que está hecho (concreto)

### Fase 0 — Scaffold
- `celora-v0/` archivado (Next 15 + NestJS + Prisma legacy).
- `celora/` nuevo: Next 16.2.4, TypeScript strict, Tailwind 4, App Router, ESLint, pnpm.
- Deps: `drizzle-orm`, `drizzle-kit`, `@supabase/ssr`, `@supabase/supabase-js`, `zod`, `react-hook-form`, `@hookform/resolvers`, `xlsx`, `postgres`, `lucide-react`, `clsx`, `tailwind-merge`, `tsx`.
- Directorios esqueleto: `app/(auth|app|platform)/`, `components/`, `db/`, `lib/`, `actions/`, `scripts/`.
- Archivos base: `drizzle.config.ts`, `.env.example`, `.env.local`, `CLAUDE.md`, `README.md`.

### Fase 1 — DB schema + seeds
- `db/schema.ts` — 12 tablas Drizzle con `pgSchema('celora')`, 7 enums, relations, tipos inferidos.
- `db/client.ts` — postgres-js + drizzle, `prepare: false` (transaction pooler).
- `db/migrations/0000_init_celora_schema.sql` — preamble (pgcrypto + schema + helpers).
- `db/migrations/0000_premium_speedball.sql` — SQL generado drizzle-kit (178 líneas).
- `db/migrations/apply-via-studio.sql` — versión combinable para SQL Editor.
- `scripts/db-init.ts` — aplica preamble.
- `scripts/db-apply-schema.ts` — aplica schema Drizzle via `sql.unsafe()`.
- `scripts/fix-preamble.ts` — corrige helpers tras conflicto return type (⚠️ tiró RLS zifra v0).
- `scripts/seed-from-excel.ts` — parsea Excel + idempotente upserts.
- Connection string operativa: Transaction pooler IPv4 `aws-1-us-west-2.pooler.supabase.com:6543`.
- Seed aplicado: 1 tenant Envision Latam + 8 stages + 7 activity_types + 64 clientes + 414 iniciativas + 4 users dummy + 2 allowed domains.

### Fase 2 — RLS
- `db/migrations/0002_celora_rls.sql` — 51 policies scoped a schema `celora`.
- `scripts/db-apply-rls.ts` — aplica vía `sql.unsafe()`.
- Coverage: todas las 12 tablas con policies por rol (platform_admin / owner / lead / consultor).

---

## Fase 3 — completada (2026-04-22)

### Archivos creados

| Archivo | Descripción |
|---|---|
| `lib/supabase/server.ts` | `getSupabaseServer()` con cookies async + remember-me maxAge |
| `lib/supabase/client.ts` | `getSupabaseBrowser()` singleton memoizado |
| `lib/supabase/admin.ts` | `getSupabaseAdmin()` service_role singleton |
| `lib/supabase/middleware.ts` | `updateSession(request)` helper para proxy.ts |
| `lib/auth/remember-me.ts` | Cookie `celora_remember_me` — maxAge 30d vs session |
| `lib/auth/tenant.ts` | `getEnvisionTenantId()` con cache en memoria |
| `lib/validations/auth.ts` | 6 schemas Zod + tipos exportados |
| `actions/auth.ts` | 9 server actions auth completas |
| `app/(auth)/layout.tsx` | Layout centrado auth |
| `app/(auth)/login/page.tsx` | Login + magic link + rememberMe |
| `app/(auth)/register/page.tsx` | Register con domain gate error |
| `app/(auth)/forgot-password/page.tsx` | Forgot password — mensaje neutro |
| `app/(auth)/reset-password/page.tsx` | Reset password con Suspense (useSearchParams) |
| `app/(auth)/welcome/page.tsx` | Welcome + polling 10s activación |
| `app/auth/callback/route.ts` | OAuth/magic link/invite callback |
| `proxy.ts` | Proxy Next.js 16 (reemplaza middleware.ts) |

### Checklist pendiente manual

- [ ] Supabase Dashboard → Settings → API → Extra schemas → agregar `celora` (para exponer schema via REST).
- [ ] Supabase Dashboard → Authentication → URL Configuration → Site URL: `http://localhost:3000` (dev) y `https://celora.vercel.app` (prod).
- [ ] Supabase Dashboard → Authentication → Email Templates — dejar defaults (custom en fase posterior).
- [ ] Supabase Dashboard → Authentication → Providers → Email → Enable magic link (OTP).
- [ ] Verificar `allowed_email_domains` tiene `dev.local` y `envision.cl` (seed ya lo hizo).

---

## Fase 3 — documentación original (Auth Supabase)

### Entregables

1. **Supabase SSR clients**:
   - `lib/supabase/server.ts` — `createServerClient` con cookies() Next
   - `lib/supabase/client.ts` — `createBrowserClient` para componentes cliente
   - `lib/supabase/middleware.ts` — helper refresh session en middleware

2. **Server actions auth** (`actions/auth.ts`):
   - `signInWithPassword({email, password, rememberMe})`
   - `signInWithMagicLink({email})`
   - `signUp({email, password, name})` — valida domain ∈ `allowed_email_domains` server-side + crea row `users` con `active=false, role='consultor', tenant_id=envision`
   - `forgotPassword({email})` — `resetPasswordForEmail`
   - `resetPassword({token, newPassword})`
   - `signOut()`
   - `adminInviteUser({email, name, role, canProjects, canSupport})` — requiere role=owner, usa service_role `auth.admin.inviteUserByEmail` + insert users active=true
   - `activateUser({userId})` — owner activa pending consultor + emit notif

3. **Validaciones Zod** (`lib/validations/auth.ts`):
   - email regex estándar
   - password min 8 chars + al menos 1 dígito
   - rememberMe bool
   - domain gate server-side

4. **Cookie strategy** (`lib/auth/remember-me.ts`):
   - `remember=true` → cookie maxAge 30 días
   - `remember=false` → session cookie (expira al cerrar browser)
   - Implementado vía `@supabase/ssr` cookies options

5. **Post-signup app_metadata**:
   - Server action post-signUp llama `supabase.auth.admin.updateUserById(id, { app_metadata: { app_id: 'celora', tenant_id, role } })` con service_role
   - JWT se refresca en próximo login (o `session.refresh()` inmediato)

6. **Pages auth mínimas funcionales** (UI pulida en Fase 8):
   - `app/(auth)/login/page.tsx` — form email+password+rememberMe, link magic+forgot
   - `app/(auth)/register/page.tsx` — form email+name+password, error si domain fuera de whitelist
   - `app/(auth)/forgot-password/page.tsx`
   - `app/(auth)/reset-password/page.tsx`
   - `app/(auth)/welcome/page.tsx` — mensaje pending + polling cada 10s al status `active` via server action + redirect `/hoy` cuando active=true

### Defaults Fase 3 (sin preguntar)

- Signup hook: **server action con service_role** (no Edge Function)
- Password: **mínimo 8 chars + 1 dígito**
- Email templates: **Supabase defaults** (custom después)
- Magic link: **habilitado** junto a password
- Emails: **single external flow** (reset + Supabase invite); resto es notificaciones in-app (Fase 6)

### Pendiente Fase 3 (dependencias externas)

- Exponer schema `celora` en Supabase Dashboard → Settings → API → Extra schemas (tarea manual una sola vez).
- Validar que `allowed_email_domains` tiene `envision.cl` y `dev.local` (seed ya lo hizo).

---

## Convenciones internas

### Naming
- DB: snake_case, inglés, prefix schema `celora.`
- TS: camelCase, export tipos inferidos Drizzle (`export type User = typeof users.$inferSelect`)
- Paths: minúsculas con guiones
- UI copy: español Chile (Envision)

### Migraciones
- Nunca `drizzle-kit push` (requiere TTY). Usar scripts `db-apply-*.ts` con `sql.unsafe()`.
- SQL idempotente obligatorio (`IF NOT EXISTS`, `OR REPLACE`, `DROP ... IF EXISTS` antes `CREATE`).
- Pool de conexión siempre `{ prepare: false, max: 1 }`.

### Secretos
- `.env.local` (gitignored): DATABASE_URL, anon, service_role, DEV_BYPASS_SECRET.
- NO commitear keys.

### Coexistencia Supabase
- Schema `celora` aislado. Solo tocar helpers `public.celora_role()` (propios) + `public.get_app_id()` / `public.get_tenant_id()` (shared, NUNCA DROP).
- Ver memoria `chestech_supabase_coexistence.md`.

---

## Fase 4 — completada (2026-04-22)

### Archivos creados
| Archivo | Descripción |
|---|---|
| `lib/auth/dev-bypass.ts` | HMAC SHA-256 sign/verify + cookie helpers + `isDevBypassAllowed()` |
| `lib/auth/session.ts` | `getSession() / requireSession() / requireRole()` — merge bypass + Supabase |
| `lib/auth/host.ts` | `getCeloraHost()` lee header `x-celora-host` desde proxy |
| `actions/dev-bypass.ts` | `setDevSession(role)` valida seed users + redirect; `clearDevSession()` |
| `app/dev/login/page.tsx` | 4 botones owner/lead/consultor/platform_admin. `notFound()` si no allowed |
| `proxy.ts` | Host detect (header host / query `?host=`), bypass skip Supabase, inyecta `x-celora-host` |

### Decisiones F4
- Cookie `celora_dev_bypass` httpOnly + sameSite lax + maxAge 8h + HMAC SHA-256 (`DEV_BYPASS_SECRET` min 16 chars).
- Payload: `{userId, email, role, tenantId, issuedAt}` — base64url body + base64url signature.
- Env gate: `NODE_ENV !== 'production' || VERCEL_ENV === 'preview'`.
- Host detection: header `host` `startsWith('admin-celora'|'admin.')` → platform; query `?host=admin|platform|tenant` override (dev localhost).
- Proxy inyecta `x-celora-host` response header para `getCeloraHost()` leer en server components.
- Bypass presente → proxy skip `updateSession()` (no toca Supabase cookies).

### Pendiente Fase 4
- Role gate en route groups `(app)` vs `(platform)` — se hará cuando F7 materialice layouts.
- Logout button reusable wrapper (`clearDevSession` + `signOut` según source) — F5 o F7.

## Fase 5 — completada (2026-04-22)

### Archivos creados (11)
- Helpers: `lib/audit/log.ts`, `lib/notifications/emit.ts` (fire-and-forget)
- Zod: `lib/validations/{time-entries,novelties,users,clients,initiatives,domains}.ts`
- Actions: `actions/{time-entries,novelties,users,clients,initiatives,domains}.ts`
- `pnpm tsc --noEmit` pasa 0 errores.

### TODOs documentados
1. Lead scope approve: puede aprobar cualquier entrada del tenant — falta definir "equipo" en schema.
2. `ticketId` required condicional: necesita columna config en `activity_types`.
3. `clients` + `initiatives` usan `active=false` (no tienen `deleted_at`). Migración futura para consistencia.

### Decisiones
- `unassignUserFromInitiative` hard delete (tabla unión).
- `domains.removeAllowedDomain` hard delete.
- Overlap check novelties vía Drizzle query (no async Zod refine).
- `approveTimeEntry`/`approveNovelty` idempotentes (no-op si ya approved).

## Fase 6 — completada (2026-04-22)

- `actions/notifications.ts` (listNotifications / getUnreadCount / markAsRead / markAllAsRead)
- `components/notifications/bell.tsx` (client, polling 30s, popover 10 items, mark-all)
- `components/notifications/list-item.tsx`
- `lib/notifications/types.ts` (NotificationItem + formatNotificationIcon + formatRelativeTime)
- `app/(auth)/welcome/page.tsx` — detecta `account_activated` notif → redirect inmediato

## Fase 7 — completada (2026-04-22, post-audit Opus)

### Archivos
- Layouts: `app/(app)/layout.tsx`, `app/(platform)/layout.tsx` (top nav + bell real + logout + role gates)
- Pages tenant: hoy, novedades, clientes, iniciativas, aprobaciones, equipo, dominios
- Pages platform: platform (stats), tenants, usuarios, audit
- UI: `components/ui/{button,card,input,select,table}.tsx`

### Audit Opus — fixes aplicados
- `bell-placeholder.tsx` eliminado.
- Ambos layouts importan `@/components/notifications/bell` real + fetch `getUnreadCount + listNotifications` server-side + pasan `initialCount / initialItems` como props.
- Platform layout ganó bell (antes no tenía).

### Riesgos detectados (test UI)
1. `equipo/page.tsx` handleUpdate: `canRegisterProjects === 'true'` — HTML checkbox nativo envía `value` attr (default `'on'`) cuando tildado, no `'true'`. Testear tildar + submit + DB refresh.
2. Bell polling 30s sin `document.visibilityState` — tab inactivo sigue polleando.
3. Actions inline `'use server'` por page — duplicación tolerable F7, refactor opcional F8.

## Olas UX 1+2+3 completadas (2026-04-23, Sonnet secuencial + audit Opus)

### Ola 1 — Idempotencia + UX quick wins
- `components/forms/form-submit.tsx` — `FormSubmit` + `SubmitButton` con `useTransition` + toast Sonner
- `components/forms/initiative-combobox.tsx` — combobox fuzzy search + cmdk (button/popover shadcn)
- `components/time-entry/create-form.tsx` + `components/time-entry/copy-yesterday-dialog.tsx`
- `components/novelty/create-form.tsx`, `components/approvals/approval-buttons.tsx`, `components/auth/invite-form.tsx`
- `actions/time-entries.ts` — `duplicateTimeEntry`, `getYesterdayEntries`, `getRecentInitiatives`, delete defensive
- `lib/validations/time-entries.ts` — `superRefine` ticketId requerido si `kind='support'`
- 5 forms migrados a toast (hoy, novedades, aprobaciones, invite). update/deactivate quedó Ola 2.
- Idempotencia: submit-lock cliente via useTransition (no DB unique). Doble click → 1 row.

### Ola 2 — Jerarquía + calendario + edit
- **Schema**: `users.lead_id` self-ref + migración `db/migrations/0003_add_lead_id.sql` + script `scripts/db-apply-lead-id.ts` (aplicar con `pnpm tsx scripts/db-apply-lead-id.ts`)
- `components/time-entry/edit-dialog.tsx` — dialog edit con checkboxes "copiar campos" + warning si reviewed
- `components/users/update-user-form.tsx` + `deactivate-user-button.tsx` — migrado a client + toast (Ola 1 leftover)
- `components/tree/tree-node.tsx` recursivo con status dot (verde/amber/rojo/gris)
- `app/(app)/equipo/arbol/page.tsx` (owner) + `app/(app)/equipo/arbol/[userId]/page.tsx` drill-down mes
- `components/calendar/day-cell.tsx` + `app/(app)/calendario/page.tsx` — grid 7×5 con colores + Sheet lateral
- `components/approvals/batch-approval-bar.tsx` + `approvals-client.tsx` — checkboxes + barra flotante batch
- Lead scope real: `aprobaciones` filtra por `users.leadId === session.user.id`
- Batch actions: `batchApproveTimeEntries/batchRejectTimeEntries/batchApproveNovelties/batchRejectNovelties`
- Nav ganó "Calendario"

### Ola 3 — Admin + smart notifs
- `app/(app)/equipo/import/page.tsx` + `components/users/bulk-import-form.tsx` + `bulkImportUsers` — CSV upload sin deps
- `app/api/cron/weekly-digest/route.ts` — notif resumen lun-vie semana pasada a owners/leads. Auth `x-cron-secret`. Idempotente por `data->>'week'`.
- `app/api/cron/missing-entries-reminder/route.ts` — notif consultor/lead/owner sin entries ayer día hábil. Idempotente por `data->>'reminder_for_date'`.
- `components/onboarding/tour.tsx` — 3 pasos consultor primera vez. Cookie `celora_tour_seen` httpOnly.
- `actions/onboarding.ts` — `markTourSeen`, `hasTourSeen`
- Bolsa horas soporte: widget en `/hoy` cuando selecciona iniciativa support (total/usado/restante + alerta <10h). Columna "Bolsa: X/Y" en `/iniciativas`.
- Edit dialog completa: botón "Solicitar revisión al líder" para entries ya approved/rejected → notif al lead + audit
- Calendar Sheet: botón "Crear entrada este día" pre-filled con fecha
- `createTimeEntry` emite notif al `leadId` del consultor tras insert (fire-and-forget)

### ENV vars nuevas F10 deploy
- `CRON_SECRET` — random 32 chars para auth routes `/api/cron/*`

### Vercel crons (F10 vercel.json)
```json
{
  "crons": [
    { "path": "/api/cron/weekly-digest", "schedule": "0 11 * * 1" },
    { "path": "/api/cron/missing-entries-reminder", "schedule": "30 11 * * 1-5" }
  ]
}
```

### Pendiente manual usuario
- Ejecutar migración schema lead_id: `pnpm tsx scripts/db-apply-lead-id.ts`
- Crear `CRON_SECRET` en `.env.local` para probar local

## Hotfix consultor nav (2026-04-23)

Restricción rol consultor:
- **Nav consultor**: solo Hoy + Novedades (removidos Clientes, Iniciativas, Aprobaciones, Equipo, Dominios)
- **Route gates**: `/clientes`, `/iniciativas`, `/aprobaciones` redirigen `/hoy` si `role === 'consultor'` (defensa en profundidad)
- **Novedades**: consultor SÍ crea/ve sus propias. Lead/Owner aprueban vía `/aprobaciones`.
- Motivo: consultor debe replicar flujo Excel (solo imputar horas + pedir vacaciones).

## Hotfix tw-animate-css (2026-04-23)

- shadcn init agregó `@import "tw-animate-css"` en globals.css
- Turbopack + Tailwind 4 no resuelve `exports.style` del package.json
- Fix: removido el import. Sheet sigue funcional sin slide animation. Si se necesitan animaciones, copiar CSS local.

## Hotfixes test UI (2026-04-22 post-F7)

1. **Bell setState updater bug**: `refresh()` dentro de `setOpen((prev) => {...})` causaba `Cannot update Router while rendering NotificationBell`. Fix: `const willOpen = !open; setOpen(willOpen); if (willOpen) void refresh();`.
2. **Root `/` era redirect**: ahora hero público con CTAs `/login` + `/register` + link dev bypass condicional. Logged users ven CTA "Ir a la app".

## Fase 9 — completada (2026-04-23)

### Archivos
- `lib/export/xlsx-builder.ts` — helper puro `buildCeloraXlsx(rows) → Uint8Array`. Headers bold, col widths, DD/MM/YYYY.
- `app/api/export/xlsx/route.ts` — GET handler Node runtime. Scope rol (consultor propio, owner/lead filtra userId o tenant completo, platform_admin 403). 3 queries Drizzle (entries+joins, assignments `inArray`, direct users).
- `components/export/export-xlsx-form.tsx` — client form date+consultor select+download.
- `app/(app)/hoy/page.tsx` — Card "Exportar mis horas".
- `app/(app)/aprobaciones/page.tsx` — Card "Exportar equipo" con dropdown consultores.

### Mapeo jefe/lider v1 (no hay tabla Team)
- JEFE_DE_PROYECTO: `initiative_assignments.role_on_project = 'manager'` (fallback) o `time_entries.managerId` (override directo)
- LIDER_TECNICO: `initiative_assignments.role_on_project = 'tech_lead'` o `time_entries.techLeadId`
- Sin assignment → string vacío

### TODO
- Bold headers depende `cellStyles: true` en write opts (xlsx 0.18.x). Si se upgrade xlsx verificar API.

## Fase 8 — completada (2026-04-23)

### Archivos nuevos
- `components.json` shadcn config (zinc dark, CSS vars, RSC)
- `lib/utils.ts` (cn helper)
- 19 shadcn/ui components: badge, button, card, checkbox, dialog, dropdown-menu, form, input, label, select, separator, sheet, skeleton, sonner, table, tabs, textarea + custom empty-state + page-header
- `components/layout/nav-link.tsx` + `mobile-nav.tsx` (Sheet hamburger)
- `app/(app)/loading.tsx` + `app/(platform)/loading.tsx` skeletons

### Archivos editados
- `app/layout.tsx` — `dark` class + `<Toaster richColors position="top-right" />`
- `app/globals.css` — shadcn zinc CSS vars + `tw-animate-css`
- Ambos layouts (app + platform) — MobileNav + NavLink consolidado
- `bell.tsx` — **fix visibility**: `document.visibilityState === 'hidden'` skip + `visibilitychange` listener
- 12 pages migradas a shadcn Card/Table/Badge/Button/Label/PageHeader/EmptyState

### Deps agregadas
`tw-animate-css`, `class-variance-authority`

### Decisiones
- NO migré forms a client-side + toast (7 páginas con server actions + redirect `?error=` siguen). UX aceptable para tool interno mono-tenant. Toaster instalado para uso futuro.
- Paleta **no cambió** — mantiene zinc dark (shadcn default). NO purple v0.
- Fuentes Geist siguen.
- Checkbox equipo: agent verificó que usa `<select>` con values `'true'`/`'false'` — no era bug en práctica.

### TODOs
- Auth pages (login/register/forgot/reset/welcome) siguen UI mínima F3 — migrar a shadcn Card+Label en F10.
- Toast migration incremental opcional si UX concreto rompe.

## Notas para próximas fases

- **Fase 10**: polish auth pages shadcn + README + Vercel deploy (2 projects: celora + admin-celora) + env vars + seed prod + docs cliente Envision.
- **Fase 7**: UI mínima HTML + shadcn defaults; pulido en Fase 8.
- **Fase 9**: export XLSX formato Envision original (reusar `v0/apps/web/app/api/export/xlsx/route.ts`).

---

## Registro de incidentes / decisiones

| Fecha | Evento | Acción |
|---|---|---|
| 2026-04-22 | `DROP CASCADE` en helper public tiró 19 RLS policies schema `zifra` v0 | Registrado en `SecondBrain/01-CHESTECH/Supabase-Staging.md` regla no-CASCADE. Zifra v0 queda roto (se reescribe con Zifra nuevo, sesión paralela). |
| 2026-04-22 | Región Supabase cambió a `us-west-2` (doc decía `us-east-1`) | Actualizado `.env.local` + `Supabase-Staging.md`. |
| 2026-04-22 | SaaS scaffold (plans/subscriptions/billing) aplazado para Celora | Celora NO es SaaS cobrable ni toca Wompi. Mono-tenant Envision directo. Patrón común queda documentado en `Supabase-Staging.md` para otros productos. |
