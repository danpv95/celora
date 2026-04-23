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

-- === Drizzle generated schema ===
CREATE SCHEMA "celora";

CREATE TYPE "celora"."area" AS ENUM('bi', 'dev', 'rpa', 'qa');
CREATE TYPE "celora"."entry_status" AS ENUM('pending', 'approved', 'rejected');
CREATE TYPE "celora"."kind" AS ENUM('project', 'support');
CREATE TYPE "celora"."notification_type" AS ENUM('account_activated', 'time_entry_approved', 'time_entry_rejected', 'novelty_approved', 'novelty_rejected', 'user_invited', 'domain_added', 'custom');
CREATE TYPE "celora"."novelty_type" AS ENUM('vacation', 'sick_leave', 'permit', 'holiday', 'training');
CREATE TYPE "celora"."role" AS ENUM('platform_admin', 'owner', 'lead', 'consultor');
CREATE TYPE "celora"."role_on_project" AS ENUM('manager', 'tech_lead', 'consultor');
CREATE TABLE "celora"."activity_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "activity_types_name_unique" UNIQUE("name")
);

CREATE TABLE "celora"."allowed_email_domains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"domain" text NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "allowed_email_domains_tenant_id_domain_unique" UNIQUE("tenant_id","domain")
);

CREATE TABLE "celora"."audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"actor_id" uuid NOT NULL,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"diff" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "celora"."clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "celora"."initiative_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"initiative_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role_on_project" "celora"."role_on_project" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "celora"."initiatives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"name" text NOT NULL,
	"external_id" text,
	"type" "celora"."kind" NOT NULL,
	"estimated_hours" numeric,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "celora"."notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"user_id" uuid NOT NULL,
	"type" "celora"."notification_type" NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"data" jsonb,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "celora"."novelties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "celora"."novelty_type" NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"notes" text,
	"status" "celora"."entry_status" DEFAULT 'pending' NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"rejection_reason" text,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "celora"."stages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "stages_name_unique" UNIQUE("name")
);

CREATE TABLE "celora"."tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenants_slug_unique" UNIQUE("slug")
);

CREATE TABLE "celora"."time_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"kind" "celora"."kind" NOT NULL,
	"initiative_id" uuid NOT NULL,
	"stage_id" uuid,
	"activity_type_id" uuid,
	"ticket_id" text,
	"hours" numeric(4, 2) NOT NULL,
	"notes" text,
	"manager_id" uuid,
	"tech_lead_id" uuid,
	"status" "celora"."entry_status" DEFAULT 'pending' NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"rejection_reason" text,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "celora"."users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" "celora"."role" NOT NULL,
	"area" "celora"."area",
	"can_register_projects" boolean DEFAULT true NOT NULL,
	"can_register_support" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"invited_by" uuid,
	"activated_at" timestamp with time zone,
	"remember_me" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);

ALTER TABLE "celora"."allowed_email_domains" ADD CONSTRAINT "allowed_email_domains_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."allowed_email_domains" ADD CONSTRAINT "allowed_email_domains_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."audit_logs" ADD CONSTRAINT "audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."clients" ADD CONSTRAINT "clients_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."initiative_assignments" ADD CONSTRAINT "initiative_assignments_initiative_id_initiatives_id_fk" FOREIGN KEY ("initiative_id") REFERENCES "celora"."initiatives"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."initiative_assignments" ADD CONSTRAINT "initiative_assignments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."initiatives" ADD CONSTRAINT "initiatives_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."initiatives" ADD CONSTRAINT "initiatives_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "celora"."clients"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."notifications" ADD CONSTRAINT "notifications_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."novelties" ADD CONSTRAINT "novelties_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."novelties" ADD CONSTRAINT "novelties_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."novelties" ADD CONSTRAINT "novelties_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_initiative_id_initiatives_id_fk" FOREIGN KEY ("initiative_id") REFERENCES "celora"."initiatives"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_stage_id_stages_id_fk" FOREIGN KEY ("stage_id") REFERENCES "celora"."stages"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_activity_type_id_activity_types_id_fk" FOREIGN KEY ("activity_type_id") REFERENCES "celora"."activity_types"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_manager_id_users_id_fk" FOREIGN KEY ("manager_id") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_tech_lead_id_users_id_fk" FOREIGN KEY ("tech_lead_id") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."users" ADD CONSTRAINT "users_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "celora"."users" ADD CONSTRAINT "users_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "celora"."users"("id") ON DELETE no action ON UPDATE no action;
CREATE INDEX "notifications_user_read_idx" ON "celora"."notifications" USING btree ("user_id","read_at");