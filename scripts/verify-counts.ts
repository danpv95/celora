import 'dotenv/config';
import postgres from 'postgres';

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const r = await sql`
    select 'tenants' t, count(*)::int n from celora.tenants
    union all select 'stages', count(*)::int from celora.stages
    union all select 'activity_types', count(*)::int from celora.activity_types
    union all select 'clients', count(*)::int from celora.clients
    union all select 'initiatives', count(*)::int from celora.initiatives
    union all select 'users', count(*)::int from celora.users
    union all select 'allowed_email_domains', count(*)::int from celora.allowed_email_domains
    order by t
  `;
  console.log('=== Final counts ===');
  for (const row of r) console.log(`  ${row.t.padEnd(22)}: ${row.n}`);
  await sql.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
