import { NextResponse, type NextRequest } from 'next/server';
import { backendUrl } from './lib/env';
import type { Me } from './lib/api/types';
import { ROLES, isPublicPath, landingFor, loginUrl } from './lib/routes';

// Optimistic checks only: no JWT decoding, no role decisions, no database (frontend.md §5).
// The backend checks every request. One navigation-only exception (FE-11): a logged-in user who
// opens /login is sent to their landing page, using the role from GET /api/auth/me. It grants no access.

const REFRESH_TIMEOUT_MS = 5_000;
const ME_TIMEOUT_MS = 5_000;

/** Applies Set-Cookie name=value pairs to a Cookie header. Attributes are ignored; values may contain '='. */
export function mergeSetCookies(
  cookieHeader: string | null,
  setCookies: string[],
): string {
  const jar = new Map<string, string>();
  const put = (pair: string) => {
    const i = pair.indexOf('=');
    if (i <= 0) return;
    const name = pair.slice(0, i).trim();
    if (name) jar.set(name, pair.slice(i + 1).trim());
  };
  for (const part of (cookieHeader ?? '').split(';')) put(part);
  for (const sc of setCookies) put(sc.split(';')[0]);
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}

type Refresh =
  | { kind: 'ok'; setCookies: string[] }
  | { kind: 'dead'; setCookies: string[] }
  | { kind: 'failed' };

async function refresh(cookieHeader: string): Promise<Refresh> {
  try {
    const res = await fetch(`${backendUrl()}/api/auth/refresh`, {
      method: 'POST',
      headers: { cookie: cookieHeader },
      cache: 'no-store',
      signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
    });
    if (res.ok) return { kind: 'ok', setCookies: res.headers.getSetCookie() };
    if (res.status === 401)
      return { kind: 'dead', setCookies: res.headers.getSetCookie() };
    return { kind: 'failed' };
  } catch {
    // Network error or timeout: keep the cookies so the next request can retry (auth.md §3).
    return { kind: 'failed' };
  }
}

/**
 * For a request with a session on /login (FE-11): where to send the user instead of the form,
 * or null to show the form (no user, a failed call or an unknown role). Server-side, so a guest's
 * browser never receives a 401 from /auth/me.
 */
async function loggedInDestination(
  cookieHeader: string,
): Promise<string | null> {
  try {
    const res = await fetch(`${backendUrl()}/api/auth/me`, {
      headers: { cookie: cookieHeader },
      cache: 'no-store',
      signal: AbortSignal.timeout(ME_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const me = (await res.json()) as Partial<
      Pick<Me, 'role' | 'mustChangePassword'>
    >;
    const role = ROLES.find((r) => r === me.role);
    if (!role) return null;
    return me.mustChangePassword ? '/change-password' : landingFor(role);
  } catch {
    // Backend unreachable or a bad body: show the form; logging in again still works.
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/uploads' ||
    pathname.startsWith('/uploads/')
  ) {
    const res = NextResponse.rewrite(new URL(pathname + search, backendUrl()));
    res.headers.set(
      'x-frontend-release',
      process.env.APP_RELEASE_SHA ?? 'local',
    );
    return res;
  }
  const headers = new Headers(req.headers);
  // Always ours: a client must not choose the path used to build `next`.
  headers.set('x-current-path', pathname + search);

  let authenticated = req.cookies.has('access_token');
  let reason: 'expired' | undefined;
  let setCookies: string[] = [];

  if (!authenticated && req.cookies.has('refresh_token')) {
    const result = await refresh(req.headers.get('cookie') ?? '');
    if (result.kind === 'ok') {
      headers.set(
        'cookie',
        mergeSetCookies(req.headers.get('cookie'), result.setCookies),
      );
      setCookies = result.setCookies;
      authenticated = true;
    } else if (result.kind === 'dead') {
      setCookies = result.setCookies;
      reason = 'expired';
    }
  }

  // Only with a session cookie: a guest on /login causes no backend call at all.
  const loggedInTarget =
    authenticated && pathname === '/login'
      ? await loggedInDestination(headers.get('cookie') ?? '')
      : null;

  const res = loggedInTarget
    ? NextResponse.redirect(new URL(loggedInTarget, req.url), 307)
    : !authenticated && !isPublicPath(pathname)
      ? NextResponse.redirect(
          new URL(loginUrl(pathname + search, reason), req.url),
          307,
        )
      : NextResponse.next({ request: { headers } });
  for (const c of setCookies) res.headers.append('set-cookie', c);
  res.headers.set('x-frontend-release', process.env.APP_RELEASE_SHA ?? 'local');
  return res;
}

export const config = {
  matcher: [
    '/api/:path*',
    '/uploads/:path*',
    '/((?!api|uploads|_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
};
