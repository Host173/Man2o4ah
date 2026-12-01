// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const cookies = vi.fn();
const headers = vi.fn();
vi.mock('next/headers', () => ({ cookies, headers }));

const { serverFetch, publicFetch } = await import('./server');
const { ApiError } = await import('./errors');

const fetchMock = vi.fn<typeof fetch>();
const lastInit = () =>
  fetchMock.mock.calls.at(-1)![1] as RequestInit & { next?: unknown };
const lastHeaders = () => new Headers(lastInit().headers);

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('BACKEND_URL', 'http://backend:4000');
  cookies.mockResolvedValue({ toString: () => 'access_token=abc; theme=dark' });
  fetchMock.mockResolvedValue(Response.json({ ok: true }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('serverFetch', () => {
  it('calls BACKEND_URL/api<path> and forwards the cookie header from cookies()', async () => {
    await expect(serverFetch('/auth/me')).resolves.toEqual({ ok: true });
    expect(fetchMock.mock.calls[0][0]).toBe('http://backend:4000/api/auth/me');
    expect(lastHeaders().get('cookie')).toBe('access_token=abc; theme=dark');
  });

  it('uses no-store', async () => {
    await serverFetch('/auth/me');
    expect(lastInit().cache).toBe('no-store');
  });

  it('sets content-type for a JSON body', async () => {
    await serverFetch('/x', { method: 'POST', json: { a: 1 } });
    expect(lastInit().body).toBe('{"a":1}');
    expect(lastHeaders().get('content-type')).toBe('application/json');
  });

  it('sends a FormData body without content-type', async () => {
    const body = new FormData();
    body.set('f', 'v');
    await serverFetch('/upload', {
      method: 'POST',
      body,
      headers: { 'content-type': 'x' },
    });
    expect(lastInit().body).toBe(body);
    expect(lastHeaders().has('content-type')).toBe(false);
  });

  it('refuses json and body together', async () => {
    await expect(serverFetch('/x', { json: {}, body: 'x' })).rejects.toThrow(
      'not both',
    );
  });

  it('returns undefined for 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(
      serverFetch('/x', { method: 'DELETE' }),
    ).resolves.toBeUndefined();
  });

  it('throws ApiError for non-2xx', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ code: 'NOT_FOUND', message: 'Nope' }, { status: 404 }),
    );
    const e = await serverFetch('/x').catch((err: unknown) => err);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  it('throws NETWORK_ERROR when fetch throws', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(serverFetch('/x')).rejects.toMatchObject({
      statusCode: 0,
      code: 'NETWORK_ERROR',
    });
  });

  it('passes an abort signal (timeout)', async () => {
    await serverFetch('/x');
    expect(lastInit().signal).toBeInstanceOf(AbortSignal);
  });

  it('throws a plain Error for a path without a leading /', async () => {
    const e = await serverFetch('auth/me').catch((err: unknown) => err);
    expect(e).toBeInstanceOf(Error);
    expect(e).not.toBeInstanceOf(ApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('publicFetch', () => {
  it('never calls cookies()/headers() and uses force-cache with revalidate and tags', async () => {
    await expect(
      publicFetch('/blog/posts/1', { revalidate: 300, tags: ['post:1'] }),
    ).resolves.toEqual({
      ok: true,
    });
    expect(cookies).not.toHaveBeenCalled();
    expect(headers).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://backend:4000/api/blog/posts/1',
    );
    expect(lastInit().cache).toBe('force-cache');
    expect(lastInit().next).toEqual({ revalidate: 300, tags: ['post:1'] });
    expect(lastHeaders().has('cookie')).toBe(false);
  });

  it('throws ApiError for non-2xx and NETWORK_ERROR when fetch throws', async () => {
    fetchMock.mockResolvedValueOnce(new Response('oops', { status: 500 }));
    await expect(
      publicFetch('/x', { revalidate: false }),
    ).rejects.toMatchObject({ code: 'UNKNOWN_ERROR' });
    fetchMock.mockRejectedValueOnce(new Error('down'));
    await expect(
      publicFetch('/x', { revalidate: false }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });
});
