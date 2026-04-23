/**
 * Applies lead_id migration to celora.users via postgres-js.
 * Idempotent: ADD COLUMN IF NOT EXISTS + CREATE INDEX IF NOT EXISTS.
 * Usage: pnpm tsx scripts/db-apply-lead-id.ts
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

  const sqlFile = join(process.cwd(), 'db/migrations/0003_add_lead_id.sql');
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
    const rawStatements = contents
      .split(/;\s*\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('--'));

    console.log(`\nApplying ${rawStatements.length} statements from 0003_add_lead_id.sql…\n`);

    for (const stmt of rawStatements) {
      const stripped = stmt.replace(/--.*$/gm, '').trim();
      if (!stripped) continue;

      try {
        await sql.unsafe(stmt + ';');
        ok++;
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
    process.exit(1);
  } else {
    console.log('\nDone. Run the app — users.lead_id is ready.');
  }
}

main().catch((err) => {
  console.error('\nFATAL:', err);
  process.exit(1);
});
