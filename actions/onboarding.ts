'use server';

import { cookies } from 'next/headers';

const TOUR_COOKIE = 'celora_tour_seen';

export async function hasTourSeen(): Promise<boolean> {
  const jar = await cookies();
  return jar.get(TOUR_COOKIE)?.value === '1';
}

export async function markTourSeen(): Promise<void> {
  const jar = await cookies();
  jar.set(TOUR_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365, // 1 year
  });
}
