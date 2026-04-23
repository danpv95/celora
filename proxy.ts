import { NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { DEV_BYPASS_COOKIE } from '@/lib/auth/dev-bypass';

export type CeloraHost = 'tenant' | 'platform';

const HOST_HEADER = 'x-celora-host';
const HOST_OVERRIDE_QUERY = 'host';

function detectHost(request: NextRequest): CeloraHost {
  const override = request.nextUrl.searchParams.get(HOST_OVERRIDE_QUERY);
  if (override === 'admin' || override === 'platform') return 'platform';
  if (override === 'tenant') return 'tenant';

  const host = request.headers.get('host') ?? '';
  if (host.startsWith('admin-celora') || host.startsWith('admin.')) return 'platform';
  return 'tenant';
}

export async function proxy(request: NextRequest) {
  const celoraHost = detectHost(request);
  const hasBypass = request.cookies.has(DEV_BYPASS_COOKIE);

  const response = hasBypass
    ? NextResponse.next({ request })
    : await updateSession(request);

  response.headers.set(HOST_HEADER, celoraHost);
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
