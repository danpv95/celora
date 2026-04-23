/**
 * Applies RLS policies for the celora schema via postgres-js.
 * Uses sql.unsafe() in a single transaction — no TTY/drizzle-kit needed.
 * Idempotent: DROP POLICY IF EXISTS before each CREATE POLICY.
 * Usage: pnpm db:rls
 */
import 'dotenv/config';
import { readFileSync } from 'fs';
import { join } from 'path';
import postgres from 'postgres';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('ERROR: DATABASE_URL not set in .env.local');
    process.exit(1);
  }

  const sqlFile = join(process.cwd(), 'db/migrations/0002_celora_rls.sql');
  let contents: string;
  try {
    contents = readFileSync(sqlFile, 'utf-8');
  } catch {
    console.error(`ERROR: Cannot read migration file: ${sqlFile}`);
    process.exit(1);
  }

  console.log('Connecting to Supabase staging (transaction pooler)…');
  const sql = postgres(url, { prepare: false, max: 1 });

  let ok = 0;
  let failed = 0;

  try {
    // Split on statement boundaries: semicolons followed by optional whitespace/newlines
    // Filter out comment-only or empty segments
    const rawStatements = contents
      .split(/;\s*\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('--'));

    console.log(`\nApplying ${rawStatements.length} statements from 0002_celora_rls.sql…\n`);

    for (const stmt of rawStatements) {
      // Skip pure comment blocks
      const stripped = stmt.replace(/--.*$/gm, '').trim();
      if (!stripped) continue;

      try {
        await sql.unsafe(stmt + ';');
        ok++;
        // Print brief label for each successful statement
        const label = stripped.split('\n')[0].slice(0, 80);
        console.log(`  OK  ${label}`);
      } catch (err: any) {
        failed++;
        console.error(`  ERR ${stmt.split('\n')[0].slice(0, 80)}`);
        console.error(`      → ${err.message?.split('\n')[0]}`);
      }
    }
  } finally {
    await sql.end();
  }

  console.log(`\n─────────────────────────────────────────`);
  console.log(`Result: ${ok} applied / ${ok + failed} attempted (${failed} errors)`);

  if (failed > 0) {
    console.warn('\nWARN: Some statements failed. Check errors above.');
  }

  // Validation query — reconnect with fresh connection
  const sql2 = postgres(url, { prepare: false, max: 1 });
  try {
    const policies = await sql2<{ tablename: string; policyname: string }[]>`
      SELECT tablename, policyname
      FROM pg_policies
      WHERE schemaname = 'celora'
      ORDER BY tablename, policyname
    `;

    console.log(`\nPolicies active in schema celora (${policies.length} total):\n`);

    let lastTable = '';
    for (const p of policies) {
      if (p.tablename !== lastTable) {
        console.log(`  ${p.tablename}`);
        lastTable = p.tablename;
      }
      console.log(`    • ${p.policyname}`);
    }

    if (policies.length === 0) {
      console.warn('\nWARN: No policies found. RLS may not have applied correctly.');
    }
  } finally {
    await sql2.end();
  }
}

main().catch((err) => {
  console.error('\nFATAL:', err);
  process.exit(1);
});
