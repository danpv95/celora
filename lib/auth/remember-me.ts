import { cookies } from 'next/headers';

export const REMEMBER_ME_COOKIE = 'celora_remember_me';

export async function setRememberMe(value: boolean) {
  const store = await cookies();
  store.set(REMEMBER_ME_COOKIE, value ? '1' : '0', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function getRememberMe(): Promise<boolean> {
  const store = await cookies();
  return store.get(REMEMBER_ME_COOKIE)?.value === '1';
}
