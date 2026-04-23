import { db } from '@/db/client';
import { tenants } from '@/db/schema';
import { eq } from 'drizzle-orm';

let cachedTenantId: string | null = null;

export async function getEnvisionTenantId() {
  if (cachedTenantId) return cachedTenantId;
  const [t] = await db.select().from(tenants).where(eq(tenants.slug, 'envision')).limit(1);
  if (!t) throw new Error('Envision tenant not seeded');
  cachedTenantId = t.id;
  return cachedTenantId;
}
