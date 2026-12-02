// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const headerValues = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({ toString: () => 'access_token=abc' }),
  headers: async () => ({ get: (k: string) => headerValues.get(k) ?? null }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error('NEXT_REDIRECT:' + url);
  },
}));
// React's `cache` only memoizes inside a React Server Components request, which a unit test
// can't create. Stand in a one-slot memo per test ("one request scope") to check that
// getCurrentUser is wrapped with it.
let scope = 0;
vi.mock('react', () => ({
  cache: <T>(fn: () => Promise<T>) => {
    let memo: { scope: number; value: Promise<T> } | null = null;
    return () => {
      if (!memo || memo.scope !== scope) memo = { scope, value: fn() };
      return memo.value;
    };
  },
}));

const { getCurrentUser, requireRole, requireUser } = await import('./auth');

const me = {
  _id: '1',
  name: 'A',
  email: 'a@x.com',
  role: 'user' as const,
  status: 'active' as const,
  preferredCurrency: 'USD',
  mustChangePassword: false,
};
const fetchMock = vi.fn<typeof fetch>();
const err = (status: number, code: string) =>
  Response.json({ code, message: code }, { status });

beforeEach(() => {
  scope++;
  headerValues.clear();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('getCurrentUser', () => {
  it('returns the user on 200', async () => {
    fetchMock.mockResolvedValue(Response.json(me));
    await expect(getCurrentUser()).resolves.toEqual(me);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/auth\/me$/);
  });

  it.each(['NOT_AUTHENTICATED', 'TOKEN_EXPIRED', 'SESSION_EXPIRED'])(
    'returns null on 401 %s',
    async (code) => {
      fetchMock.mockResolvedValue(err(401, code));
      await expect(getCurrentUser()).resolves.toBeNull();
    },
  );

  it('rethrows on 500 (a down backend is an error, not logged out)', async () => {
    fetchMock.mockResolvedValue(err(500, 'INTERNAL_ERROR'));
    await expect(getCurrentUser()).rejects.toMatchObject({ statusCode: 500 });
  });

  it('fetches once when called twice in one request scope', async () => {
    fetchMock.mockImplementation(async () => Response.json(me));
    await getCurrentUser();
    await getCurrentUser();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('requireUser', () => {
  it('redirects a missing user to login with next from x-current-path and reason=expired', async () => {
    headerValues.set('x-current-path', '/bookings?tab=past');
    fetchMock.mockResolvedValue(err(401, 'SESSION_EXPIRED'));
    await expect(requireUser()).rejects.toThrow(
      'NEXT_REDIRECT:/login?next=%2Fbookings%3Ftab%3Dpast&reason=expired',
    );
  });

  it.each(['//evil.com', '//x/evil'])(
    'ignores an unsafe x-current-path %s (next=/)',
    async (spoofed) => {
      headerValues.set('x-current-path', spoofed);
      fetchMock.mockResolvedValue(err(401, 'NOT_AUTHENTICATED'));
      await expect(requireUser()).rejects.toThrow(
        'NEXT_REDIRECT:/login?next=%2F&reason=expired',
      );
    },
  );

  it('sends mustChangePassword users to /change-password', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ ...me, mustChangePassword: true }),
    );
    await expect(requireUser()).rejects.toThrow(
      'NEXT_REDIRECT:/change-password',
    );
  });

  it('allows a forced password change when allowPasswordChange is set', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ ...me, mustChangePassword: true }),
    );
    await expect(
      requireUser({ allowPasswordChange: true }),
    ).resolves.toMatchObject({ _id: '1' });
  });

  it('returns the user', async () => {
    fetchMock.mockResolvedValue(Response.json(me));
    await expect(requireUser()).resolves.toEqual(me);
  });
});

describe('requireRole', () => {
  it('returns the user with the right role', async () => {
    fetchMock.mockResolvedValue(Response.json({ ...me, role: 'admin' }));
    await expect(requireRole('admin')).resolves.toMatchObject({
      role: 'admin',
    });
  });

  it('redirects a wrong role to /no-access', async () => {
    fetchMock.mockResolvedValue(Response.json(me));
    await expect(requireRole('admin', 'hotel_moderator')).rejects.toThrow(
      'NEXT_REDIRECT:/no-access',
    );
  });

  it('accepts any role when none are listed', async () => {
    fetchMock.mockResolvedValue(Response.json(me));
    await expect(requireRole()).resolves.toEqual(me);
  });

  it('still sends mustChangePassword users to /change-password', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ ...me, role: 'admin', mustChangePassword: true }),
    );
    await expect(requireRole('admin')).rejects.toThrow(
      'NEXT_REDIRECT:/change-password',
    );
  });
});
