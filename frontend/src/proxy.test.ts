// @vitest-environment node
import {
  getRedirectUrl,
  unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config, mergeSetCookies, proxy } from './proxy';

const ORIGIN = 'http://localhost:3000';
const req = (
  path: string,
  cookie?: string,
  extra: Record<string, string> = {},
) =>
  new NextRequest(ORIGIN + path, {
    headers: { ...(cookie ? { cookie } : {}), ...extra },
  });

/** A request header forwarded to the app by NextResponse.next({ request: { headers } }). */
const forwarded = (res: Response, name: string) => {
  const keys =
    res.headers.get('x-middleware-override-headers')?.split(',') ?? [];
  return keys.includes(name)
    ? res.headers.get('x-middleware-request-' + name)
    : null;
};
const isNext = (res: Response) => res.headers.get('x-middleware-next') === '1';

const NEW_ACCESS =
  'access_token=new.jwt.value==; Max-Age=900; Path=/; HttpOnly; Secure; SameSite=Lax';
const CLEAR = [
  'access_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly',
  'refresh_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly',
];
const withSetCookies = (status: number, setCookies: string[]) => {
  const h = new Headers();
  for (const c of setCookies) h.append('set-cookie', c);
  return new Response(status === 204 ? null : '{}', { status, headers: h });
};

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('BACKEND_URL', 'http://backend:4000');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

describe('matcher', () => {
  it.each(['/_next/static/x.js', '/_next/image', '/favicon.ico'])(
    'skips %s',
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    },
  );

  it.each(['/bookings', '/', '/blog/abc', '/api/x', '/uploads/a.jpg'])(
    'runs on %s',
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    },
  );
});

describe('proxy', () => {
  it.each(['/api/health?probe=1', '/uploads/tickets/example.pdf'])(
    'rewrites %s using the runtime backend without refreshing or redirecting',
    async (path) => {
      for (const backend of [
        'https://staging.example',
        'https://live.example',
      ]) {
        vi.stubEnv('BACKEND_URL', backend);
        const res = await proxy(req(path, 'refresh_token=stale'));
        expect(res.headers.get('x-middleware-rewrite')).toBe(backend + path);
        expect(res.headers.get('location')).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
      }
    },
  );

  it('lets a guest open a public page and forwards x-current-path', async () => {
    const res = await proxy(req('/flights?from=CAI'));
    expect(isNext(res)).toBe(true);
    expect(forwarded(res, 'x-current-path')).toBe('/flights?from=CAI');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('redirects a guest on a protected page to login with next (307)', async () => {
    const res = await proxy(req('/bookings?tab=past'));
    expect(res.status).toBe(307);
    expect(getRedirectUrl(res)).toBe(
      `${ORIGIN}/login?next=%2Fbookings%3Ftab%3Dpast`,
    );
  });

  it('lets a request with access_token through a protected page', async () => {
    const res = await proxy(req('/bookings', 'access_token=abc'));
    expect(isNext(res)).toBe(true);
    expect(forwarded(res, 'x-current-path')).toBe('/bookings');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('overwrites a client-sent x-current-path', async () => {
    const res = await proxy(
      req('/bookings', 'access_token=abc', { 'x-current-path': '//evil.com' }),
    );
    expect(forwarded(res, 'x-current-path')).toBe('/bookings');
  });

  it('refresh success → continues, sets the cookie and forwards the new access_token', async () => {
    fetchMock.mockResolvedValue(withSetCookies(200, [NEW_ACCESS]));
    const res = await proxy(req('/bookings', 'refresh_token=r.t=; theme=dark'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://backend:4000/api/auth/refresh');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('cookie')).toBe(
      'refresh_token=r.t=; theme=dark',
    );
    expect(init?.signal).toBeInstanceOf(AbortSignal);

    expect(isNext(res)).toBe(true);
    expect(res.headers.getSetCookie()).toEqual([NEW_ACCESS]);
    const cookie = forwarded(res, 'cookie');
    expect(cookie).toContain('access_token=new.jwt.value==');
    expect(cookie).toContain('refresh_token=r.t=');
    expect(cookie).toContain('theme=dark');
  });

  it('refresh 401 on a protected page → login with reason=expired and the clearing Set-Cookie headers', async () => {
    fetchMock.mockResolvedValue(withSetCookies(401, CLEAR));
    const res = await proxy(req('/bookings', 'refresh_token=dead'));
    expect(res.status).toBe(307);
    expect(getRedirectUrl(res)).toBe(
      `${ORIGIN}/login?next=%2Fbookings&reason=expired`,
    );
    expect(res.headers.getSetCookie()).toEqual(CLEAR);
  });

  it('refresh 401 on a public page → continues with the clearing headers', async () => {
    fetchMock.mockResolvedValue(withSetCookies(401, CLEAR));
    const res = await proxy(req('/blog/abc', 'refresh_token=dead'));
    expect(isNext(res)).toBe(true);
    expect(res.headers.getSetCookie()).toEqual(CLEAR);
  });

  it('refresh network error on a protected page → login without reason and no clearing headers', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const res = await proxy(req('/bookings', 'refresh_token=r'));
    expect(getRedirectUrl(res)).toBe(`${ORIGIN}/login?next=%2Fbookings`);
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it('refresh 500 keeps the cookies and continues as a guest', async () => {
    fetchMock.mockResolvedValue(withSetCookies(500, CLEAR));
    const res = await proxy(req('/bookings', 'refresh_token=r'));
    expect(getRedirectUrl(res)).toBe(`${ORIGIN}/login?next=%2Fbookings`);
    expect(res.headers.getSetCookie()).toEqual([]);
  });
});

describe('a logged-in user on /login (FE-11)', () => {
  const me = (role: string, mustChangePassword = false) =>
    Response.json({ _id: 'u1', role, mustChangePassword });

  it('makes no backend call for a guest without session cookies', async () => {
    const res = await proxy(req('/login?next=%2Fbookings&reason=action'));
    expect(isNext(res)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['user', '/'],
    ['admin', '/admin'],
    ['airline_moderator', '/moderator/airline'],
    ['hotel_moderator', '/moderator/hotel'],
  ])(
    'sends a %s to %s, asking /auth/me with their cookies',
    async (role, landing) => {
      fetchMock.mockResolvedValue(me(role));
      const res = await proxy(
        req('/login?next=%2Fbookings', 'access_token=abc'),
      );
      expect(res.status).toBe(307);
      expect(getRedirectUrl(res)).toBe(ORIGIN + landing);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('http://backend:4000/api/auth/me');
      expect(new Headers(init?.headers).get('cookie')).toBe('access_token=abc');
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    },
  );

  it('sends a user who must change the password to /change-password', async () => {
    fetchMock.mockResolvedValue(me('user', true));
    const res = await proxy(req('/login', 'access_token=abc'));
    expect(getRedirectUrl(res)).toBe(`${ORIGIN}/change-password`);
  });

  it.each([
    ['a 401', () => Promise.resolve(withSetCookies(401, []))],
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['an unknown role', () => Promise.resolve(me('superuser'))],
    ['a non-JSON body', () => Promise.resolve(new Response('<html>'))],
  ])('shows the form on %s from /auth/me', async (_, answer) => {
    fetchMock.mockImplementation(answer);
    const res = await proxy(req('/login', 'access_token=abc'));
    expect(isNext(res)).toBe(true);
    expect(res.headers.get('location')).toBeNull();
  });

  it('after a silent refresh, asks /auth/me with the new cookie and keeps its Set-Cookie', async () => {
    fetchMock
      .mockResolvedValueOnce(withSetCookies(200, [NEW_ACCESS]))
      .mockResolvedValueOnce(me('hotel_moderator'));
    const res = await proxy(req('/login', 'refresh_token=r.t='));
    expect(getRedirectUrl(res)).toBe(`${ORIGIN}/moderator/hotel`);
    expect(res.headers.getSetCookie()).toEqual([NEW_ACCESS]);
    const [, init] = fetchMock.mock.calls[1];
    expect(new Headers(init?.headers).get('cookie')).toContain(
      'access_token=new.jwt.value==',
    );
  });

  it('a dead session on /login shows the form with the clearing headers and no /auth/me call', async () => {
    fetchMock.mockResolvedValue(withSetCookies(401, CLEAR));
    const res = await proxy(req('/login', 'refresh_token=dead'));
    expect(isNext(res)).toBe(true);
    expect(res.headers.getSetCookie()).toEqual(CLEAR);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not ask /auth/me on other pages', async () => {
    const res = await proxy(req('/register', 'access_token=abc'));
    expect(isNext(res)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('mergeSetCookies', () => {
  it('keeps values containing = and replaces existing names', () => {
    expect(
      mergeSetCookies('a=1; access_token=old; b=x=y', [
        'access_token=new==; Path=/',
      ]),
    ).toBe('a=1; access_token=new==; b=x=y');
  });

  it('ignores attributes', () => {
    expect(
      mergeSetCookies(null, [
        'access_token=abc; Max-Age=900; Path=/; Expires=Wed, 21 Oct 2026 07:28:00 GMT; HttpOnly; Secure; SameSite=Lax',
      ]),
    ).toBe('access_token=abc');
  });
});
