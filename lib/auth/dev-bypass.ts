import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const DEV_BYPASS_COOKIE = 'celora_dev_bypass';

export type DevBypassRole = 'owner' | 'lead' | 'consultor' | 'platform_admin';

export type DevBypassPayload = {
  userId: string;
  email: string;
  role: DevBypassRole;
  tenantId: string | null;
  issuedAt: number;
};

export function isDevBypassAllowed(): boolean {
  if (process.env.NODE_ENV !== 'production') return true;
  if (process.env.VERCEL_ENV === 'preview') return true;
  return false;
}

function getSecret(): string {
  const secret = process.env.DEV_BYPASS_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('DEV_BYPASS_SECRET missing or too short (min 16 chars)');
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac('sha256', getSecret()).update(payload).digest('base64url');
}

export function encodeDevBypass(payload: DevBypassPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = sign(body);
  return `${body}.${sig}`;
}

export function decodeDevBypass(token: string): DevBypassPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  if (!timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (
      typeof parsed.userId !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.role !== 'string' ||
      typeof parsed.issuedAt !== 'number'
    ) {
      return null;
    }
    return parsed as DevBypassPayload;
  } catch {
    return null;
  }
}

export async function setDevBypassCookie(payload: DevBypassPayload) {
  const store = await cookies();
  store.set(DEV_BYPASS_COOKIE, encodeDevBypass(payload), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });
}

export async function clearDevBypassCookie() {
  const store = await cookies();
  store.delete(DEV_BYPASS_COOKIE);
}

export async function getDevBypassPayload(): Promise<DevBypassPayload | null> {
  if (!isDevBypassAllowed()) return null;
  const store = await cookies();
  const raw = store.get(DEV_BYPASS_COOKIE)?.value;
  if (!raw) return null;
  return decodeDevBypass(raw);
}
