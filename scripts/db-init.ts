/**
 * Applies the preamble SQL before drizzle-kit push.
 * Creates: pgcrypto extension, celora schema, public helpers.
 * Safe to run multiple times (all statements are idempotent).
 *
 * Usage: pnpm tsx scripts/db-init.ts
 */
import postgres from 'postgres';
import { readFileSync } from 'fs';
import { join } from 'path';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const sql = postgres(url, { prepare: false });
const preamble = readFileSync(
  join(process.cwd(), 'db/migrations/0000_init_celora_schema.sql'),
  'utf8',
);

async function main() {
  console.log('Applying preamble SQL (schema + extensions + helpers)...');
  await sql.unsafe(preamble);
  console.log('Done.');
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
