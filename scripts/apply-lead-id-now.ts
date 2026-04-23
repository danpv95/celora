import 'dotenv/config';
import postgres from 'postgres';

const url = process.env.DATABASE_URL!;
const sql = postgres(url, { prepare: false, max: 1 });

await sql.unsafe('alter table celora.users add column if not exists lead_id uuid references celora.users(id);');
console.log('ALTER ok');
await sql.unsafe('create index if not exists idx_users_lead_id on celora.users(lead_id);');
console.log('INDEX ok');
await sql.end();
