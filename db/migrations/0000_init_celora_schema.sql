-- Fase 1 preamble: extensions + schema + public helpers
-- Run this BEFORE drizzle-kit push via: pnpm tsx scripts/db-init.ts

-- Extension needed for gen_random_uuid() on older PG versions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create celora schema (idempotent)
CREATE SCHEMA IF NOT EXISTS celora;

-- Shared helpers in public (safe to run multiple times across products)
CREATE OR REPLACE FUNCTION public.get_app_id() RETURNS TEXT
LANGUAGE SQL STABLE AS $$
  SELECT COALESCE(
    (current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'app_id'),
    'unknown'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_tenant_id() RETURNS TEXT
LANGUAGE SQL STABLE AS $$
  SELECT COALESCE(
    (current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'tenant_id'),
    ''
  );
$$;

-- Celora-specific role helper (used in Fase 2 RLS policies)
CREATE OR REPLACE FUNCTION public.celora_role() RETURNS TEXT
LANGUAGE SQL STABLE AS $$
  SELECT (current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'role');
$$;
