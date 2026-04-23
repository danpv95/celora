# Celora v1 — Arquitectura

Diagramas ASCII del sistema. Fuente de verdad técnica para onboarding y auditoría.

---

## 1. Capas

```
┌─────────────────────────────────────────────────────────────────┐
│  BROWSER                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌─────────────────────┐   │
│  │ Hero public  │  │ /dev/login   │  │ /hoy /novedades     │   │
│  │ /            │  │ 4 roles      │  │ /clientes ... etc   │   │
│  └──────┬───────┘  └──────┬───────┘  └──────────┬──────────┘   │
└─────────┼──────────────────┼──────────────────────┼─────────────┘
          │                  │                      │
          ▼                  ▼                      ▼
┌─────────────────────────────────────────────────────────────────┐
│  NEXT.JS 16 (Vercel Node runtime)                                │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │  proxy.ts  (host detect + bypass check)                    │ │
│  │  ├─ admin-celora.* → x-celora-host: platform              │ │
│  │  ├─ celora.*       → x-celora-host: tenant                │ │
│  │  └─ dev-bypass cookie presente → skip updateSession()     │ │
│  └─────────────────────────┬─────────────────────────────────┘ │
│                            │                                     │
│  ┌─────────────────────────▼─────────────────────────────────┐ │
│  │  Layouts (server components)                               │ │
│  │  ├─ app/(app)/layout.tsx       — tenant (owner/lead/cons) │ │
│  │  ├─ app/(platform)/layout.tsx  — platform_admin           │ │
│  │  │                                                         │ │
│  │  │  getSession() → merge [dev-bypass] [supabase]          │ │
│  │  │  fetch bell initial data (server-side, no flash)       │ │
│  │  └─ Role gate redirects                                    │ │
│  └─────────────────────────┬─────────────────────────────────┘ │
│                            │                                     │
│  ┌─────────────────────────▼─────────────────────────────────┐ │
│  │  Pages (server components)                                 │ │
│  │  ├─ Drizzle query directa (sin RLS — tenantId manual)     │ │
│  │  ├─ Inline server actions para create/update/delete       │ │
│  │  └─ Redirect con ?error= o ?success= query string         │ │
│  └─────────────────────────┬─────────────────────────────────┘ │
│                            │                                     │
│  ┌─────────────────────────▼─────────────────────────────────┐ │
│  │  actions/  (server actions)                                │ │
│  │  ├─ auth, dev-bypass, logout                              │ │
│  │  ├─ time-entries, novelties, clients, initiatives         │ │
│  │  ├─ users, domains, notifications                         │ │
│  │  └─ Pattern: requireRole() → zod parse → drizzle query    │ │
│  │            → emitAudit() → emitNotification()             │ │
│  └─────────────────────────┬─────────────────────────────────┘ │
│                            │                                     │
│  ┌─────────────────────────▼─────────────────────────────────┐ │
│  │  lib/                                                      │ │
│  │  ├─ auth/session.ts    getSession / requireRole            │ │
│  │  ├─ auth/dev-bypass.ts HMAC SHA-256 cookie 8h              │ │
│  │  ├─ auth/host.ts       x-celora-host reader                │ │
│  │  ├─ supabase/{server,client,admin,middleware}.ts           │ │
│  │  ├─ validations/       Zod schemas por entidad             │ │
│  │  ├─ audit/log.ts       emitAudit helper                    │ │
│  │  ├─ notifications/emit.ts                                  │ │
│  │  └─ export/xlsx-builder.ts                                 │ │
│  └─────────────────────────┬─────────────────────────────────┘ │
│                            │                                     │
│  ┌─────────────────────────▼─────────────────────────────────┐ │
│  │  db/  (Drizzle)                                            │ │
│  │  ├─ client.ts   postgres-js pooler 6543 IPv4              │ │
│  │  └─ schema.ts   12 tablas schema 'celora'                 │ │
│  └─────────────────────────┬─────────────────────────────────┘ │
└────────────────────────────┼─────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  SUPABASE (staging compartido multi-schema)                      │
│  URL: mxlkiuqcdlkjqjjveejt.supabase.co  us-west-2 pooler 6543   │
│                                                                   │
│  ┌─────────────┐  ┌────────────┐  ┌────────────┐  ┌──────────┐ │
│  │  celora     │  │  zifra     │  │  firu      │  │  public  │ │
│  │  12 tablas  │  │  (otro)    │  │  (otro)    │  │  helpers │ │
│  │  51 RLS     │  │            │  │            │  │  shared  │ │
│  └─────────────┘  └────────────┘  └────────────┘  └──────────┘ │
│                                                                   │
│  Auth Supabase (auth.users) + Email provider + OTP               │
└───────────────────────────────────────────────────────────────────┘
```

---

## 2. Modelo de datos (12 tablas schema `celora`)

```
┌──────────┐       ┌──────────────┐
│ tenants  │───1:N─│ allowed_     │
│  (envis) │       │ email_domains│
└────┬─────┘       └──────────────┘
     │
     ├──1:N──┐
     │       ▼
     │   ┌──────┐
     │   │ users│──────┐
     │   └──┬───┘      │
     │      │          │1:N
     │      │1:N       ▼
     │      │      ┌──────────────┐
     │      │      │ notifications│
     │      │      └──────────────┘
     │      │
     │      │      ┌──────────┐
     │      └──1:N→│ audit_   │
     │             │  logs    │
     │             └──────────┘
     ├──1:N─┐
     │      ▼
     │   ┌───────┐  1:N   ┌────────────┐
     │   │clients│────────│ initiatives│
     │   └───────┘        └──────┬─────┘
     │                           │
     │                           │1:N
     │                           ▼
     │                     ┌─────────────┐
     │                     │ initiative_ │
     │                     │ assignments │──→ users (manager/tech_lead/consultor)
     │                     └─────────────┘
     │
     ├──1:N──┐
     │       ▼
     │   ┌──────────────┐
     │   │ time_entries │──→ initiatives, stages, activity_types, users
     │   │  (soft del)  │
     │   └──────────────┘
     │
     └──1:N──┐
             ▼
         ┌───────────┐
         │ novelties │──→ users
         │ (soft del)│
         └───────────┘

Global lookup (sin tenantId):
  ┌────────┐      ┌─────────────────┐
  │ stages │      │ activity_types  │
  │  (8)   │      │      (7)        │
  └────────┘      └─────────────────┘
```

---

## 3. Flujo autorización

```
Request → proxy.ts
            │
            ├─ Extrae host → x-celora-host header
            │
            ├─ ¿Cookie celora_dev_bypass presente?
            │   ├─ SÍ → skip Supabase updateSession()
            │   └─ NO → updateSession() refresh Supabase cookie
            │
            ▼
        Layout server component
            │
            ├─ getSession() lee:
            │   ├─ 1º dev-bypass cookie (HMAC verify) → Session { source: 'dev-bypass' }
            │   └─ 2º supabase.auth.getUser() → Session { source: 'supabase' }
            │
            ├─ Role gate redirect si role != expected para layout
            │
            ▼
        Page server component
            │
            └─ requireRole('owner', 'lead') → throw si no autorizado
```

---

## 4. Flujo crear time entry (ejemplo end-to-end)

```
Usuario (consultor)
  ↓ navega /hoy
Page getSession() → session
  ↓ render form <form action={handleCreate}>
Usuario submit form
  ↓ POST → Next.js server action handleCreate(formData)
handleCreate (inline 'use server')
  ↓ call createTimeEntry(input)
actions/time-entries.ts
  ├─ requireRole('consultor', 'lead', 'owner')
  ├─ Zod parse input → validación (hours, date, etc)
  ├─ DB check initiativeId pertenece al tenant
  ├─ db.insert(timeEntries).values(...)
  ├─ emitAudit({action: 'time_entry.create', ...})
  └─ return {success: true, data: entry}
  ↓ success
handleCreate redirect('/hoy')
  ↓ browser GET /hoy
Page refresca con entry nueva en tabla
```

---

## 5. Flujo aprobación + notificación

```
Lead/Owner → /aprobaciones tab Horas
  ↓ click Approve
handleApprove({entryId}) server action
  ↓
actions/time-entries.ts approveTimeEntry(entryId)
  ├─ requireRole('owner', 'lead')
  ├─ Verifica entry pertenece al tenant
  ├─ Idempotente: si status='approved' → no-op
  ├─ db.update(timeEntries).set({status:'approved', approvedBy, approvedAt})
  ├─ emitAudit(...)
  └─ emitNotification({
      userId: entry.userId,
      type: 'time_entry_approved',
      title: 'Horas aprobadas',
      body: `${hours}h del ${date} aprobadas`,
    })
  ↓
Consultor (otra sesión)
  bell.tsx polling 30s → getUnreadCount() → count=1
  Badge rojo aparece
  Click bell → popover con notif
  Click notif → markAsRead() + opcional redirect a data.url
```

---

## 6. Deploy (F10 pending)

```
Git repo único
      │
      ├─── Vercel Project 1: "celora"
      │       aliases: celora.vercel.app
      │       env: DATABASE_URL, anon, service_role, DEV_BYPASS_SECRET
      │       host → tenant layout
      │
      └─── Vercel Project 2: "admin-celora"
              aliases: admin-celora.vercel.app
              SAME env vars
              host → platform layout (detectado por proxy.ts)
```

---

## Referencias

- `PLAN.md` — plan operacional vivo por fase
- `db/schema.ts` — source of truth de tablas
- `lib/auth/session.ts` — lógica de sesión
- `actions/` — server actions por entidad
