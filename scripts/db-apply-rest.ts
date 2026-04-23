/**
 * Applies DDL via Supabase REST API using service_role key.
 * Use when direct DB TCP connection is unavailable (IPv6-only direct host, pooler auth issues).
 *
 * Requires: SUPABASE_SERVICE_ROLE_KEY in .env.local
 *
 * Usage: pnpm tsx scripts/db-apply-rest.ts
 */
import { readFileSync } from 'fs';
import { join } from 'path';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.\n' +
    'Get the service_role key from Supabase Dashboard → Project Settings → API.',
  );
  process.exit(1);
}

const preamble = readFileSync(
  join(process.cwd(), 'db/migrations/0000_init_celora_schema.sql'),
  'utf8',
);

// drizzle-kit generates statements separated by "--> statement-breakpoint"
const drizzleMigration = readFileSync(
  join(process.cwd(), 'db/migrations/0000_premium_speedball.sql'),
  'utf8',
);

// Parse drizzle-kit migration into individual statements
const statements = drizzleMigration
  .split('--> statement-breakpoint')
  .map((s) => s.trim())
  .filter(Boolean);

async function runSql(sql: string, label: string): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY!,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed [${label}]: ${res.status} ${body}`);
  }
}

// Supabase doesn't expose a raw SQL RPC by default.
// Use the pg_dump/psql compatible approach via the management API.
// If this script fails, use Supabase Studio → SQL Editor and paste the SQL below.

async function main() {
  console.log('Note: This script requires a custom pg_execute RPC function.');
  console.log('If unavailable, paste the SQL below into Supabase Dashboard → SQL Editor:\n');

  const fullSql = [preamble, ...statements].join('\n\n');
  console.log('=== PASTE THIS IN SUPABASE SQL EDITOR ===\n');
  console.log(fullSql);
  console.log('\n=== END SQL ===\n');

  console.log('After applying the SQL, run: pnpm db:seed (with DATABASE_URL pointing to working connection)');
}

main().catch(console.error);
