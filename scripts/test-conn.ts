import 'dotenv/config';
import postgres from 'postgres';

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const r = await sql`SELECT now() as t, version() as v`;
  console.log(r[0]);
  await sql.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
