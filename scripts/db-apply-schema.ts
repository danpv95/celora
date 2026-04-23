/**
 * Applies the Drizzle-generated DDL directly via postgres-js (no TTY needed).
 * Skips statements that fail with "already exists" (idempotent-ish).
 * Safe to run multiple times.
 * Usage: pnpm dotenv -e .env.local -- tsx scripts/db-apply-schema.ts
 */
import 'dotenv/config';
import postgres from 'postgres';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error('DATABASE_URL not set'); process.exit(1); }

  const sql = postgres(url, { prepare: false });

  // Each statement is applied individually to be idempotent
  const statements = [
    // ENUMs — CREATE TYPE ... IF NOT EXISTS is PG 9.6+
    `DO $$ BEGIN CREATE TYPE "celora"."area" AS ENUM('bi','dev','rpa','qa'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE "celora"."entry_status" AS ENUM('pending','approved','rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE "celora"."kind" AS ENUM('project','support'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE "celora"."notification_type" AS ENUM('account_activated','time_entry_approved','time_entry_rejected','novelty_approved','novelty_rejected','user_invited','domain_added','custom'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE "celora"."novelty_type" AS ENUM('vacation','sick_leave','permit','holiday','training'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE "celora"."role" AS ENUM('platform_admin','owner','lead','consultor'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE "celora"."role_on_project" AS ENUM('manager','tech_lead','consultor'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,

    // Tables
    `CREATE TABLE IF NOT EXISTS "celora"."activity_types" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "name" text NOT NULL,
      "sort_order" integer NOT NULL,
      CONSTRAINT "activity_types_name_unique" UNIQUE("name")
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."tenants" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "name" text NOT NULL,
      "slug" text NOT NULL,
      "active" boolean DEFAULT true NOT NULL,
      "created_at" timestamptz DEFAULT now() NOT NULL,
      "updated_at" timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT "tenants_slug_unique" UNIQUE("slug")
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."users" (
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
      "activated_at" timestamptz,
      "remember_me" boolean DEFAULT true NOT NULL,
      "created_at" timestamptz DEFAULT now() NOT NULL,
      "updated_at" timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT "users_email_unique" UNIQUE("email")
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."stages" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "name" text NOT NULL,
      "sort_order" integer NOT NULL,
      CONSTRAINT "stages_name_unique" UNIQUE("name")
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."clients" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL,
      "name" text NOT NULL,
      "code" text,
      "active" boolean DEFAULT true NOT NULL,
      "created_at" timestamptz DEFAULT now() NOT NULL,
      "updated_at" timestamptz DEFAULT now() NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."initiatives" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL,
      "client_id" uuid NOT NULL,
      "name" text NOT NULL,
      "external_id" text,
      "type" "celora"."kind" NOT NULL,
      "estimated_hours" numeric,
      "active" boolean DEFAULT true NOT NULL,
      "created_at" timestamptz DEFAULT now() NOT NULL,
      "updated_at" timestamptz DEFAULT now() NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."initiative_assignments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "initiative_id" uuid NOT NULL,
      "user_id" uuid NOT NULL,
      "role_on_project" "celora"."role_on_project" NOT NULL,
      "created_at" timestamptz DEFAULT now() NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."notifications" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid,
      "user_id" uuid NOT NULL,
      "type" "celora"."notification_type" NOT NULL,
      "title" text NOT NULL,
      "body" text,
      "data" jsonb,
      "read_at" timestamptz,
      "created_at" timestamptz DEFAULT now() NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."novelties" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL,
      "user_id" uuid NOT NULL,
      "type" "celora"."novelty_type" NOT NULL,
      "start_date" date NOT NULL,
      "end_date" date NOT NULL,
      "notes" text,
      "status" "celora"."entry_status" DEFAULT 'pending' NOT NULL,
      "approved_by" uuid,
      "approved_at" timestamptz,
      "rejection_reason" text,
      "deleted_at" timestamptz,
      "created_at" timestamptz DEFAULT now() NOT NULL,
      "updated_at" timestamptz DEFAULT now() NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."time_entries" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL,
      "user_id" uuid NOT NULL,
      "date" date NOT NULL,
      "kind" "celora"."kind" NOT NULL,
      "initiative_id" uuid NOT NULL,
      "stage_id" uuid,
      "activity_type_id" uuid,
      "ticket_id" text,
      "hours" numeric(4,2) NOT NULL,
      "notes" text,
      "manager_id" uuid,
      "tech_lead_id" uuid,
      "status" "celora"."entry_status" DEFAULT 'pending' NOT NULL,
      "approved_by" uuid,
      "approved_at" timestamptz,
      "rejection_reason" text,
      "deleted_at" timestamptz,
      "created_at" timestamptz DEFAULT now() NOT NULL,
      "updated_at" timestamptz DEFAULT now() NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."audit_logs" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid,
      "actor_id" uuid NOT NULL,
      "action" text NOT NULL,
      "entity" text NOT NULL,
      "entity_id" uuid NOT NULL,
      "diff" jsonb,
      "created_at" timestamptz DEFAULT now() NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS "celora"."allowed_email_domains" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL,
      "domain" text NOT NULL,
      "created_by" uuid NOT NULL,
      "created_at" timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT "allowed_email_domains_tenant_id_domain_unique" UNIQUE("tenant_id","domain")
    )`,

    // FK constraints — add only if not exists via DO block
    `DO $$ BEGIN ALTER TABLE "celora"."users" ADD CONSTRAINT "users_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."users" ADD CONSTRAINT "users_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."clients" ADD CONSTRAINT "clients_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."initiatives" ADD CONSTRAINT "initiatives_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."initiatives" ADD CONSTRAINT "initiatives_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "celora"."clients"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."initiative_assignments" ADD CONSTRAINT "initiative_assignments_initiative_id_initiatives_id_fk" FOREIGN KEY ("initiative_id") REFERENCES "celora"."initiatives"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."initiative_assignments" ADD CONSTRAINT "initiative_assignments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."notifications" ADD CONSTRAINT "notifications_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."novelties" ADD CONSTRAINT "novelties_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."novelties" ADD CONSTRAINT "novelties_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."novelties" ADD CONSTRAINT "novelties_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_initiative_id_initiatives_id_fk" FOREIGN KEY ("initiative_id") REFERENCES "celora"."initiatives"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_stage_id_stages_id_fk" FOREIGN KEY ("stage_id") REFERENCES "celora"."stages"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_activity_type_id_activity_types_id_fk" FOREIGN KEY ("activity_type_id") REFERENCES "celora"."activity_types"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_manager_id_users_id_fk" FOREIGN KEY ("manager_id") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_tech_lead_id_users_id_fk" FOREIGN KEY ("tech_lead_id") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."time_entries" ADD CONSTRAINT "time_entries_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."audit_logs" ADD CONSTRAINT "audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."allowed_email_domains" ADD CONSTRAINT "allowed_email_domains_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "celora"."tenants"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN ALTER TABLE "celora"."allowed_email_domains" ADD CONSTRAINT "allowed_email_domains_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "celora"."users"("id"); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,

    // Index
    `CREATE INDEX IF NOT EXISTS "notifications_user_read_idx" ON "celora"."notifications" USING btree ("user_id","read_at")`,
  ];

  let ok = 0;
  for (const stmt of statements) {
    try {
      await sql.unsafe(stmt);
      ok++;
    } catch (err: any) {
      // Print but don't abort — some may already exist with different syntax
      console.warn(`  WARN: ${err.message?.split('\n')[0]}`);
    }
  }
  console.log(`Applied ${ok}/${statements.length} statements.`);

  // Verify tables exist
  const tables = await sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'celora' ORDER BY table_name
  `;
  console.log('Tables in celora schema:', tables.map((t: any) => t.table_name));

  await sql.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
