-- ============================================================
-- Celora v1 — RLS Policies (Fase 2)
-- Schema: celora ONLY. Never touches zifra/firu/public.
-- Idempotent: safe to re-run.
-- Helpers expected in public:
--   public.get_tenant_id() → text
--   public.celora_role()   → text
-- ============================================================

-- ─── tenants ────────────────────────────────────────────────
ALTER TABLE celora.tenants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_tenants_platform_all ON celora.tenants;
CREATE POLICY celora_tenants_platform_all ON celora.tenants
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_tenants_own_read ON celora.tenants;
CREATE POLICY celora_tenants_own_read ON celora.tenants
  FOR SELECT TO authenticated
  USING (id::text = public.get_tenant_id());

DROP POLICY IF EXISTS celora_tenants_own_update ON celora.tenants;
CREATE POLICY celora_tenants_own_update ON celora.tenants
  FOR UPDATE TO authenticated
  USING (public.celora_role() = 'owner' AND id::text = public.get_tenant_id())
  WITH CHECK (public.celora_role() = 'owner' AND id::text = public.get_tenant_id());

-- ─── users ──────────────────────────────────────────────────
ALTER TABLE celora.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_users_platform_all ON celora.users;
CREATE POLICY celora_users_platform_all ON celora.users
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_users_self_read ON celora.users;
CREATE POLICY celora_users_self_read ON celora.users
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS celora_users_owner_manage ON celora.users;
CREATE POLICY celora_users_owner_manage ON celora.users
  FOR ALL TO authenticated
  USING (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
    AND role != 'platform_admin'
  )
  WITH CHECK (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
    AND role != 'platform_admin'
  );

DROP POLICY IF EXISTS celora_users_tenant_read ON celora.users;
CREATE POLICY celora_users_tenant_read ON celora.users
  FOR SELECT TO authenticated
  USING (tenant_id::text = public.get_tenant_id());

-- ─── allowed_email_domains ──────────────────────────────────
ALTER TABLE celora.allowed_email_domains ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_domains_platform_all ON celora.allowed_email_domains;
CREATE POLICY celora_domains_platform_all ON celora.allowed_email_domains
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_domains_tenant_read ON celora.allowed_email_domains;
CREATE POLICY celora_domains_tenant_read ON celora.allowed_email_domains
  FOR SELECT TO authenticated
  USING (tenant_id::text = public.get_tenant_id());

DROP POLICY IF EXISTS celora_domains_owner_insert ON celora.allowed_email_domains;
CREATE POLICY celora_domains_owner_insert ON celora.allowed_email_domains
  FOR INSERT TO authenticated
  WITH CHECK (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_domains_owner_update ON celora.allowed_email_domains;
CREATE POLICY celora_domains_owner_update ON celora.allowed_email_domains
  FOR UPDATE TO authenticated
  USING (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id())
  WITH CHECK (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id());

DROP POLICY IF EXISTS celora_domains_owner_delete ON celora.allowed_email_domains;
CREATE POLICY celora_domains_owner_delete ON celora.allowed_email_domains
  FOR DELETE TO authenticated
  USING (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id());

-- ─── clients ────────────────────────────────────────────────
ALTER TABLE celora.clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_clients_platform_all ON celora.clients;
CREATE POLICY celora_clients_platform_all ON celora.clients
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_clients_tenant_read ON celora.clients;
CREATE POLICY celora_clients_tenant_read ON celora.clients
  FOR SELECT TO authenticated
  USING (tenant_id::text = public.get_tenant_id());

DROP POLICY IF EXISTS celora_clients_owner_insert ON celora.clients;
CREATE POLICY celora_clients_owner_insert ON celora.clients
  FOR INSERT TO authenticated
  WITH CHECK (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_clients_owner_update ON celora.clients;
CREATE POLICY celora_clients_owner_update ON celora.clients
  FOR UPDATE TO authenticated
  USING (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id())
  WITH CHECK (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id());

DROP POLICY IF EXISTS celora_clients_owner_delete ON celora.clients;
CREATE POLICY celora_clients_owner_delete ON celora.clients
  FOR DELETE TO authenticated
  USING (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id());

-- ─── initiatives ────────────────────────────────────────────
ALTER TABLE celora.initiatives ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_initiatives_platform_all ON celora.initiatives;
CREATE POLICY celora_initiatives_platform_all ON celora.initiatives
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_initiatives_tenant_read ON celora.initiatives;
CREATE POLICY celora_initiatives_tenant_read ON celora.initiatives
  FOR SELECT TO authenticated
  USING (tenant_id::text = public.get_tenant_id());

DROP POLICY IF EXISTS celora_initiatives_owner_insert ON celora.initiatives;
CREATE POLICY celora_initiatives_owner_insert ON celora.initiatives
  FOR INSERT TO authenticated
  WITH CHECK (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_initiatives_owner_update ON celora.initiatives;
CREATE POLICY celora_initiatives_owner_update ON celora.initiatives
  FOR UPDATE TO authenticated
  USING (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id())
  WITH CHECK (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id());

DROP POLICY IF EXISTS celora_initiatives_owner_delete ON celora.initiatives;
CREATE POLICY celora_initiatives_owner_delete ON celora.initiatives
  FOR DELETE TO authenticated
  USING (public.celora_role() = 'owner' AND tenant_id::text = public.get_tenant_id());

-- ─── initiative_assignments ─────────────────────────────────
ALTER TABLE celora.initiative_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_initiative_assignments_platform_all ON celora.initiative_assignments;
CREATE POLICY celora_initiative_assignments_platform_all ON celora.initiative_assignments
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_initiative_assignments_tenant_read ON celora.initiative_assignments;
CREATE POLICY celora_initiative_assignments_tenant_read ON celora.initiative_assignments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM celora.initiatives i
      WHERE i.id = initiative_id
        AND i.tenant_id::text = public.get_tenant_id()
    )
  );

DROP POLICY IF EXISTS celora_initiative_assignments_owner_insert ON celora.initiative_assignments;
CREATE POLICY celora_initiative_assignments_owner_insert ON celora.initiative_assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    public.celora_role() = 'owner'
    AND EXISTS (
      SELECT 1 FROM celora.initiatives i
      WHERE i.id = initiative_id
        AND i.tenant_id::text = public.get_tenant_id()
    )
  );

DROP POLICY IF EXISTS celora_initiative_assignments_owner_update ON celora.initiative_assignments;
CREATE POLICY celora_initiative_assignments_owner_update ON celora.initiative_assignments
  FOR UPDATE TO authenticated
  USING (
    public.celora_role() = 'owner'
    AND EXISTS (
      SELECT 1 FROM celora.initiatives i
      WHERE i.id = initiative_id
        AND i.tenant_id::text = public.get_tenant_id()
    )
  )
  WITH CHECK (
    public.celora_role() = 'owner'
    AND EXISTS (
      SELECT 1 FROM celora.initiatives i
      WHERE i.id = initiative_id
        AND i.tenant_id::text = public.get_tenant_id()
    )
  );

DROP POLICY IF EXISTS celora_initiative_assignments_owner_delete ON celora.initiative_assignments;
CREATE POLICY celora_initiative_assignments_owner_delete ON celora.initiative_assignments
  FOR DELETE TO authenticated
  USING (
    public.celora_role() = 'owner'
    AND EXISTS (
      SELECT 1 FROM celora.initiatives i
      WHERE i.id = initiative_id
        AND i.tenant_id::text = public.get_tenant_id()
    )
  );

-- ─── stages (global lookup — no tenant_id) ──────────────────
ALTER TABLE celora.stages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_stages_read_auth ON celora.stages;
CREATE POLICY celora_stages_read_auth ON celora.stages
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS celora_stages_platform_insert ON celora.stages;
CREATE POLICY celora_stages_platform_insert ON celora.stages
  FOR INSERT TO authenticated
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_stages_platform_update ON celora.stages;
CREATE POLICY celora_stages_platform_update ON celora.stages
  FOR UPDATE TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_stages_platform_delete ON celora.stages;
CREATE POLICY celora_stages_platform_delete ON celora.stages
  FOR DELETE TO authenticated
  USING (public.celora_role() = 'platform_admin');

-- ─── activity_types (global lookup — no tenant_id) ──────────
ALTER TABLE celora.activity_types ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_activity_types_read_auth ON celora.activity_types;
CREATE POLICY celora_activity_types_read_auth ON celora.activity_types
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS celora_activity_types_platform_insert ON celora.activity_types;
CREATE POLICY celora_activity_types_platform_insert ON celora.activity_types
  FOR INSERT TO authenticated
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_activity_types_platform_update ON celora.activity_types;
CREATE POLICY celora_activity_types_platform_update ON celora.activity_types
  FOR UPDATE TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_activity_types_platform_delete ON celora.activity_types;
CREATE POLICY celora_activity_types_platform_delete ON celora.activity_types
  FOR DELETE TO authenticated
  USING (public.celora_role() = 'platform_admin');

-- ─── time_entries ────────────────────────────────────────────
ALTER TABLE celora.time_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_te_platform_all ON celora.time_entries;
CREATE POLICY celora_te_platform_all ON celora.time_entries
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_te_consultor_own ON celora.time_entries;
CREATE POLICY celora_te_consultor_own ON celora.time_entries
  FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    AND tenant_id::text = public.get_tenant_id()
  )
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_te_owner_all_tenant ON celora.time_entries;
CREATE POLICY celora_te_owner_all_tenant ON celora.time_entries
  FOR ALL TO authenticated
  USING (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
  )
  WITH CHECK (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_te_lead_read ON celora.time_entries;
CREATE POLICY celora_te_lead_read ON celora.time_entries
  FOR SELECT TO authenticated
  USING (
    public.celora_role() = 'lead'
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_te_lead_update_status ON celora.time_entries;
CREATE POLICY celora_te_lead_update_status ON celora.time_entries
  FOR UPDATE TO authenticated
  USING (
    public.celora_role() = 'lead'
    AND tenant_id::text = public.get_tenant_id()
  )
  WITH CHECK (tenant_id::text = public.get_tenant_id());

-- ─── novelties ───────────────────────────────────────────────
ALTER TABLE celora.novelties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_novelties_platform_all ON celora.novelties;
CREATE POLICY celora_novelties_platform_all ON celora.novelties
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_novelties_consultor_own ON celora.novelties;
CREATE POLICY celora_novelties_consultor_own ON celora.novelties
  FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    AND tenant_id::text = public.get_tenant_id()
  )
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_novelties_owner_all_tenant ON celora.novelties;
CREATE POLICY celora_novelties_owner_all_tenant ON celora.novelties
  FOR ALL TO authenticated
  USING (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
  )
  WITH CHECK (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_novelties_lead_read ON celora.novelties;
CREATE POLICY celora_novelties_lead_read ON celora.novelties
  FOR SELECT TO authenticated
  USING (
    public.celora_role() = 'lead'
    AND tenant_id::text = public.get_tenant_id()
  );

DROP POLICY IF EXISTS celora_novelties_lead_update_status ON celora.novelties;
CREATE POLICY celora_novelties_lead_update_status ON celora.novelties
  FOR UPDATE TO authenticated
  USING (
    public.celora_role() = 'lead'
    AND tenant_id::text = public.get_tenant_id()
  )
  WITH CHECK (tenant_id::text = public.get_tenant_id());

-- ─── notifications ───────────────────────────────────────────
ALTER TABLE celora.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_notif_platform_all ON celora.notifications;
CREATE POLICY celora_notif_platform_all ON celora.notifications
  FOR ALL TO authenticated
  USING (public.celora_role() = 'platform_admin')
  WITH CHECK (public.celora_role() = 'platform_admin');

DROP POLICY IF EXISTS celora_notif_own_read ON celora.notifications;
CREATE POLICY celora_notif_own_read ON celora.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS celora_notif_own_update ON celora.notifications;
CREATE POLICY celora_notif_own_update ON celora.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS celora_notif_insert_tenant ON celora.notifications;
CREATE POLICY celora_notif_insert_tenant ON celora.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    public.celora_role() IN ('owner', 'lead', 'platform_admin')
    AND (
      public.celora_role() = 'platform_admin'
      OR tenant_id::text = public.get_tenant_id()
    )
  );

-- ─── audit_logs ──────────────────────────────────────────────
ALTER TABLE celora.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS celora_audit_platform_read ON celora.audit_logs;
CREATE POLICY celora_audit_platform_read ON celora.audit_logs
  FOR SELECT TO authenticated
  USING (public.celora_role() = 'platform_admin');

-- INSERT via service_role bypasses RLS; no INSERT policy needed.
-- Owner can read own tenant audit logs:
DROP POLICY IF EXISTS celora_audit_tenant_read ON celora.audit_logs;
CREATE POLICY celora_audit_tenant_read ON celora.audit_logs
  FOR SELECT TO authenticated
  USING (
    public.celora_role() = 'owner'
    AND tenant_id::text = public.get_tenant_id()
  );
