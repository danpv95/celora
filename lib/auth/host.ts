import { headers } from 'next/headers';

export type CeloraHost = 'tenant' | 'platform';

export async function getCeloraHost(): Promise<CeloraHost> {
  const h = await headers();
  const value = h.get('x-celora-host');
  return value === 'platform' ? 'platform' : 'tenant';
}
