/**
 * Seed Celora DB from Excel source.
 * Source: ~/Downloads/Imputación de HH.xlsx
 *
 * Inserts:
 *   - 1 tenant (Envision Latam)
 *   - 8 stages (global)
 *   - 7 activity_types (global)
 *   - N clients dedupe'd (project + support)
 *   - N initiatives (project + support)
 *   - 4 dummy users for dev bypass
 *   - 2 allowed_email_domains
 *
 * Idempotent: uses onConflictDoNothing() throughout.
 * Usage: pnpm db:seed
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import * as XLSX from 'xlsx';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../db/schema';

const EXCEL_PATH =
  process.env.EXCEL_PATH ??
  join(process.env.HOME ?? '', 'Downloads/Imputación de HH.xlsx');

// ─── Stable UUIDs for dev bypass users (reproducible seed) ────────────────────
const USER_IDS = {
  owner: '00000000-0001-0000-0000-000000000001',
  consultor: '00000000-0001-0000-0000-000000000002',
  lead: '00000000-0001-0000-0000-000000000003',
  platform: '00000000-0001-0000-0000-000000000004',
} as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Normalise a client name for deduplication. */
function normaliseClient(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip combining diacritics (tildes/accents)
    .replace(/\s+/g, ' ');
}

/** Parse "Name ; ID" → { name, externalId } */
function parseInitiativeName(raw: string): { name: string; externalId: string | null } {
  const parts = raw.split(' ; ');
  if (parts.length >= 2) {
    return {
      name: parts.slice(0, -1).join(' ; ').trim(),
      externalId: parts[parts.length - 1].trim() || null,
    };
  }
  return { name: raw.trim(), externalId: null };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');

  const client = postgres(url, { prepare: false });
  const db = drizzle(client, { schema });

  console.log('Reading Excel:', EXCEL_PATH);
  const wb = XLSX.readFile(EXCEL_PATH, { raw: false });

  // ── 1. Tenant ───────────────────────────────────────────────────────────────
  console.log('\n[1/7] Seeding tenant...');
  const [tenant] = await db
    .insert(schema.tenants)
    .values({ name: 'Envision Latam', slug: 'envision' })
    .onConflictDoNothing({ target: schema.tenants.slug })
    .returning();

  // If conflict (already exists) fetch it
  const tenantRow =
    tenant ??
    (await db.query.tenants.findFirst({
      where: (t, { eq }) => eq(t.slug, 'envision'),
    }));
  if (!tenantRow) throw new Error('Failed to resolve tenant');
  console.log(`  tenant id: ${tenantRow.id}`);

  // ── 2. Stages (global) ──────────────────────────────────────────────────────
  console.log('\n[2/7] Seeding stages...');
  const etapaSheet = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['ETAPA'], {
    header: 1,
    defval: null,
    raw: false,
  });

  // Col A rows 1-8 (0-indexed), row 0 is header
  const stageNames: string[] = [];
  for (let i = 1; i < etapaSheet.length; i++) {
    const row = etapaSheet[i] as (string | null)[];
    const name = row[0];
    if (name && typeof name === 'string' && name.trim()) {
      stageNames.push(name.trim());
    }
  }
  // stageNames already includes "NO APLICA" from sheet (row index 8)

  const stageValues = stageNames.map((name, idx) => ({ name, sortOrder: idx + 1 }));
  await db.insert(schema.stages).values(stageValues).onConflictDoNothing();
  console.log(`  inserted ${stageValues.length} stages`);

  const allStages = await db.query.stages.findMany();

  // ── 3. Activity types (global) ──────────────────────────────────────────────
  console.log('\n[3/7] Seeding activity types...');
  const activityNames: string[] = [];
  for (let i = 1; i < etapaSheet.length; i++) {
    const row = etapaSheet[i] as (string | null)[];
    const name = row[2]; // col C
    if (name && typeof name === 'string' && name.trim()) {
      activityNames.push(name.trim());
    }
  }

  const activityValues = activityNames.map((name, idx) => ({ name, sortOrder: idx + 1 }));
  await db.insert(schema.activityTypes).values(activityValues).onConflictDoNothing();
  console.log(`  inserted ${activityValues.length} activity types`);

  // ── 4. Clients + Initiatives from Base_Proyectos ────────────────────────────
  console.log('\n[4/7] Seeding projects (Base_Proyectos)...');
  const bpSheet = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['Base_Proyectos'], {
    header: 1,
    defval: null,
    raw: false,
  });

  // Row 0 = main header, Row 1 = pivot header — data starts at row 2 (index 2)
  // Only cols A-C are relevant
  type Row = [string | null, string | null, string | null, ...unknown[]];

  const clientMap = new Map<string, string>(); // normalisedName → id

  // Helper: ensure client exists, return id
  async function resolveClient(rawName: string): Promise<string> {
    const key = normaliseClient(rawName);
    if (clientMap.has(key)) return clientMap.get(key)!;

    const [inserted] = await db
      .insert(schema.clients)
      .values({ tenantId: tenantRow.id, name: rawName.trim() })
      .onConflictDoNothing()
      .returning();

    if (inserted) {
      clientMap.set(key, inserted.id);
      return inserted.id;
    }

    // Already existed — fetch by name (best effort; name may differ by case)
    const existing = await db.query.clients.findFirst({
      where: (c, { eq, and }) =>
        and(eq(c.tenantId, tenantRow.id), eq(c.name, rawName.trim())),
    });
    if (!existing) throw new Error(`Cannot resolve client: ${rawName}`);
    clientMap.set(key, existing.id);
    return existing.id;
  }

  let projectCount = 0;
  for (let i = 2; i < bpSheet.length; i++) {
    const row = bpSheet[i] as Row;
    const clientName = row[0];
    const initiativeName = row[1];
    if (!clientName || !initiativeName) continue;

    const clientId = await resolveClient(clientName);
    const { name, externalId } = parseInitiativeName(initiativeName);

    await db
      .insert(schema.initiatives)
      .values({
        tenantId: tenantRow.id,
        clientId,
        name,
        externalId,
        type: 'project',
      })
      .onConflictDoNothing();

    projectCount++;
  }
  console.log(`  ${clientMap.size} clients, ${projectCount} project initiatives`);

  // ── 5. Support initiatives from Base_Soporte ────────────────────────────────
  console.log('\n[5/7] Seeding support (Base_Soporte)...');
  const bsSheet = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['Base_Soporte'], {
    header: 1,
    defval: null,
    raw: false,
  });

  // Row 0 = headers, Row 1 = first real data row. Skip empty rows.
  let supportCount = 0;
  for (let i = 1; i < bsSheet.length; i++) {
    const row = bsSheet[i] as Row;
    const clientName = row[0];
    const initiativeName = row[1];
    if (!clientName || !initiativeName) continue;

    // Strip trailing underscore that Excel pivot adds (e.g. "AMSA_")
    const cleanClient = clientName.replace(/_$/, '').trim();
    if (!cleanClient) continue;

    const clientId = await resolveClient(cleanClient);
    const { name, externalId } = parseInitiativeName(initiativeName);

    await db
      .insert(schema.initiatives)
      .values({
        tenantId: tenantRow.id,
        clientId,
        name,
        externalId,
        type: 'support',
      })
      .onConflictDoNothing();

    supportCount++;
  }
  console.log(`  ${supportCount} support initiatives`);

  // ── 6. Dummy users for dev bypass ───────────────────────────────────────────
  console.log('\n[6/7] Seeding dummy users...');
  const dummyUsers: schema.NewUser[] = [
    {
      id: USER_IDS.owner,
      tenantId: tenantRow.id,
      email: 'owner@dev.local',
      name: 'Owner Dev',
      role: 'owner',
      active: true,
      canRegisterProjects: true,
      canRegisterSupport: true,
    },
    {
      id: USER_IDS.consultor,
      tenantId: tenantRow.id,
      email: 'consultor@dev.local',
      name: 'Consultor Dev',
      role: 'consultor',
      active: true,
      canRegisterProjects: true,
      canRegisterSupport: true,
    },
    {
      id: USER_IDS.lead,
      tenantId: tenantRow.id,
      email: 'lead@dev.local',
      name: 'Lead Dev',
      role: 'lead',
      active: true,
    },
    {
      id: USER_IDS.platform,
      tenantId: null,
      email: 'platform@dev.local',
      name: 'Platform Admin',
      role: 'platform_admin',
      active: true,
    },
  ];

  await db.insert(schema.users).values(dummyUsers).onConflictDoNothing();
  console.log(`  inserted ${dummyUsers.length} dummy users`);

  // ── 7. Allowed email domains ─────────────────────────────────────────────────
  console.log('\n[7/7] Seeding allowed email domains...');
  await db
    .insert(schema.allowedEmailDomains)
    .values([
      { tenantId: tenantRow.id, domain: 'envision.cl', createdBy: USER_IDS.owner },
      { tenantId: tenantRow.id, domain: 'dev.local', createdBy: USER_IDS.owner },
    ])
    .onConflictDoNothing();
  console.log('  inserted envision.cl, dev.local');

  // ── Summary ──────────────────────────────────────────────────────────────────
  console.log('\n=== Seed complete ===');
  const counts = await Promise.all([
    db.select().from(schema.tenants),
    db.select().from(schema.stages),
    db.select().from(schema.activityTypes),
    db.select().from(schema.clients),
    db.select().from(schema.initiatives),
    db.select().from(schema.users),
    db.select().from(schema.allowedEmailDomains),
  ]);
  console.log(`  tenants:               ${counts[0].length}`);
  console.log(`  stages:                ${counts[1].length}`);
  console.log(`  activity_types:        ${counts[2].length}`);
  console.log(`  clients:               ${counts[3].length}`);
  console.log(`  initiatives:           ${counts[4].length}`);
  console.log(`  users:                 ${counts[5].length}`);
  console.log(`  allowed_email_domains: ${counts[6].length}`);

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
