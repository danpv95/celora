-- Ola 2: add lead_id self-referential column to celora.users
-- Idempotent: uses IF NOT EXISTS

alter table celora.users add column if not exists lead_id uuid references celora.users(id);

create index if not exists idx_users_lead_id on celora.users(lead_id);
