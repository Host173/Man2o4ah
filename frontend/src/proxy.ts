import { NextResponse, type NextRequest } from 'next/server';
import { backendUrl } from './lib/env';
import { isPublicPath, loginUrl } from './lib/routes';

// Optimistic checks only: no JWT decoding, no role decisions, no database (frontend.md §5).
// The backend checks every request.

const REFRESH_TIMEOUT_MS = 5_000;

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

  const res =
    !authenticated && !isPublicPath(pathname)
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
