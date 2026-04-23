/**
 * Drops conflicting public helpers (wrong return type) then re-applies preamble.
 * Safe: functions are stateless helpers, no data is lost.
 */
import 'dotenv/config';
import postgres from 'postgres';
import { readFileSync } from 'fs';
import { join } from 'path';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error('DATABASE_URL not set'); process.exit(1); }

  const sql = postgres(url, { prepare: false });

  console.log('Dropping conflicting helper functions...');
  await sql.unsafe(`
    DROP FUNCTION IF EXISTS public.get_app_id() CASCADE;
    DROP FUNCTION IF EXISTS public.get_tenant_id() CASCADE;
    DROP FUNCTION IF EXISTS public.celora_role() CASCADE;
  `);
  console.log('Done dropping.');

  console.log('Re-applying preamble SQL...');
  const preamble = readFileSync(
    join(process.cwd(), 'db/migrations/0000_init_celora_schema.sql'),
    'utf8',
  );
  await sql.unsafe(preamble);
  console.log('Preamble applied successfully.');

  // Verify
  const fns = await sql`
    SELECT proname, pg_get_function_result(oid) as ret
    FROM pg_proc
    WHERE proname IN ('get_app_id','get_tenant_id','celora_role')
      AND pronamespace = 'public'::regnamespace
  `;
  console.log('Helpers now in DB:', fns);

  await sql.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
