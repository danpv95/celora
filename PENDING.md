# Celora v1 — Pendientes próxima sesión

**Estado:** 92% — funcional end-to-end. F10 deploy pendiente.
**Última sesión:** 2026-04-23

---

## 🔴 Críticos (bloquean piloto Envision)

- [ ] **Dev bypass cookie expira 8h mid-sesión** — user logged out sin aviso. Fix: refresh silencioso cuando TTL < 1h. Archivo: `lib/auth/dev-bypass.ts`.
- [ ] **Bell polling 30s sin throttle en concurrencia** — ya bajado a 60s esta sesión. Si >50 users simultáneos evaluar Supabase Realtime.
- [ ] **`createTimeEntry` notif al lead silenciosa si falla** — try/catch silencia error. Fix: log + toast si lead no notificado. Archivo: `actions/time-entries.ts`.

## 🟡 UX rota — Ola 4 ✅ COMPLETADA (Sonnet, 2026-04-23)

- [x] **Combobox iniciativas default solo assigned** + toggle "Ver todas" — `assignedIds` prop
- [x] **Calendario mobile vertical** — layout horizontal compacto `<768px`
- [x] **Edit dialog checkbox preferencias localStorage** — key `celora_edit_copy_prefs`
- [x] **Árbol owner único + sección "Sin líder asignado"** — orphans separados
- [x] **Bolsa horas null contract** → "Sin contrato definido · Usadas: Xh"
- [x] **Batch reject motivo per-entry** — Textarea individual + motivo común propagable

## 🟢 Polish / cosméticos

- [x] **Auth pages migrar a shadcn** ✅ 2026-04-23 — 5 pages dark zinc + `password-input.tsx` con show/hide Eye/EyeOff + layout dark bg-zinc-950.
- [ ] **Loading states per-page** — hoy hay solo skeleton genérico por route group.
- [ ] **Error boundaries `error.tsx`** por ruta — evitar pantalla blanca en crash runtime.
- [ ] **Logout button confirmación** — click accidental actual.
- [ ] **Hero `/` logged user** → nav top no muestra rol actual.
- [ ] **Tour onboarding responsive** — `[data-tour]` CSS selector frágil en mobile.
- [ ] **CSV import valida domain pre-submit** — actualmente falla en server.
- [ ] **Calendar sheet agregar entrada refresca grid** tras crear (actualmente user cree que falló).
- [ ] **Hotfix bold headers XLSX** depende `cellStyles: true` xlsx 0.18.x — verificar al upgrade.

## 📦 Deploy (F10) — bloquean producción

- [ ] **Vercel Project 1**: `celora` — host tenant (`celora.vercel.app`)
- [ ] **Vercel Project 2**: `admin-celora` — mismo repo, aliases distintos
- [ ] **Env vars prod** ambos projects:
  - `DATABASE_URL` (pooler)
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `DEV_BYPASS_SECRET` — **regenerar** 32 chars random para prod
  - `CRON_SECRET` — generar ahora con `openssl rand -hex 16`
- [ ] **`vercel.json` crons**:
  ```json
  {
    "crons": [
      { "path": "/api/cron/weekly-digest", "schedule": "0 11 * * 1" },
      { "path": "/api/cron/missing-entries-reminder", "schedule": "30 11 * * 1-5" }
    ]
  }
  ```
- [ ] **Supabase Dashboard config** (solo para auth email real, dev bypass no requiere):
  - Settings → API → Extra schemas → agregar `celora`
  - Auth → URL Configuration → Site URL `https://celora.vercel.app`
  - Auth → Providers → Email → habilitar magic link (OTP)

## 👤 Owner test canónico (planeado)

- [ ] Registrar owner test: `celora.test@mail.com` / password `Test1234!` (consistencia con Zifra `zifra.test@mail.com`).
- [ ] Remover/mitigar dev bypass eventualmente una vez Dashboard config + owner test funcionando.
- [ ] Dominio `mail.com` debe agregarse en `celora.allowed_email_domains` antes del signup.

## 🤔 Cross-tenant staging Supabase compartido

**Pregunta**: ¿User registrado en Zifra staging (`danpv95@gmail.com`) puede login en Celora?

**Respuesta**: Técnicamente sí para **auth** pero no funcional:

1. `auth.users` es compartido entre schemas (tabla global Supabase).
2. Supabase SignIn con `danpv95@gmail.com` + password → succeeds (credencial válida).
3. Pero `celora.users` NO tiene row para ese `auth.users.id` → app rompe:
   - `getSession()` busca en `celora.users` → retorna null.
   - `adminInviteUser` falla si domain `gmail.com` no está en `celora.allowed_email_domains`.
4. Para funcionar en Celora necesitarías:
   - Agregar `gmail.com` a `celora.allowed_email_domains` (o registrar con dominio whitelisted).
   - Crear row en `celora.users` con mismo `id` que `auth.users.id`, `tenant_id = envision`, role owner/consultor.
   - Eso se hace manual vía SQL o vía el flujo `signUp` (que crea users row tras signup).

**Aislamiento actual**: correcto. Cada schema valida su propio `allowed_email_domains` + RLS impide leer rows de otro schema.

---

## 📋 Fases recapitulación

### Completadas (13 olas)

| # | Entregable |
|---|---|
| F0 Scaffold | Next 16 + Drizzle + pnpm |
| F1 DB + seeds | 12 tablas + 64 clientes + 414 iniciativas |
| F2 RLS | 51 policies schema celora |
| F3 Auth Supabase | 9 actions + 5 pages |
| F4 Dev bypass + host | HMAC cookie 8h + proxy |
| F5 CRUD + Zod | 6 entidades + audit + notifs helpers |
| F6 Notifications | Bell 60s polling + mark read |
| F7 Pages UI funcional | 14 pages + 2 layouts |
| F8 UI shadcn | 19 components + mobile + skeletons |
| F9 Export XLSX | Route + scope por rol |
| Ola 1 Idempotencia + UX | Submit-lock + combobox + copy-yesterday |
| Ola 2 Jerarquía + calendar | Tree + calendario + edit + batch |
| Ola 3 Admin + crons | CSV + digest + tour + bolsa |

### Pendientes

| Fase | Esfuerzo | Bloquea |
|---|---|---|
| **Ola 4 fixes UX** | 3-4h (en curso Sonnet) | No — quick wins |
| **Ola 5 auth pages shadcn** | 1-2h | No — cosmético |
| **Ola 6 loading + error boundaries** | 2h | No — robustez |
| **F10 deploy** | 1-2h + manual Dashboard | Sí — piloto |
| **Ola 7 paleta brand** | 2-3h | No — decisión marketing |
| **Ola 8 tests E2E** | 4-6h | No — confianza |

---

## 🎯 Al retomar sesión

1. Verifica que Ola 4 Sonnet agent terminó sin conflictos (`pnpm tsc --noEmit`).
2. Smoke test manual los 15 bugs UX para confirmar cuáles rompen piloto.
3. Decide F10 deploy ahora vs después de Ola 5/6.
4. Aplicar Supabase Dashboard config (5min) + registrar owner test canónico.
