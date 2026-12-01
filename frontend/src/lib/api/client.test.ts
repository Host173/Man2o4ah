// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from './client';
import { ApiError } from './errors';

const err = (status: number, code: string) =>
  Response.json({ statusCode: status, code, message: code }, { status });

const fetchMock = vi.fn<typeof fetch>();
const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));
const refreshCount = () =>
  urls().filter((u) => u === '/api/auth/refresh').length;

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('apiFetch', () => {
  it('returns 200 JSON, same origin', async () => {
    fetchMock.mockResolvedValue(Response.json({ a: 1 }));
    await expect(apiFetch('/things')).resolves.toEqual({ a: 1 });
    expect(urls()).toEqual(['/api/things']);
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('same-origin');
  });

  it('returns undefined for 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(apiFetch('/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('throws ApiError for non-2xx', async () => {
    fetchMock.mockResolvedValue(err(409, 'SEATS_UNAVAILABLE'));
    const e = await apiFetch('/x').catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ statusCode: 409, code: 'SEATS_UNAVAILABLE' });
  });

  it('TOKEN_EXPIRED → one refresh → one retry → success', async () => {
    fetchMock
      .mockResolvedValueOnce(err(401, 'TOKEN_EXPIRED'))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(Response.json({ ok: true }));
    await expect(
      apiFetch('/me/things', { method: 'POST', json: { a: 1 } }),
    ).resolves.toEqual({ ok: true });
    expect(urls()).toEqual([
      '/api/me/things',
      '/api/auth/refresh',
      '/api/me/things',
    ]);
    expect(fetchMock.mock.calls[2][1]?.body).toBe('{"a":1}');
  });

  it('refresh fails → SESSION_EXPIRED and no retry', async () => {
    fetchMock
      .mockResolvedValueOnce(err(401, 'TOKEN_EXPIRED'))
      .mockResolvedValueOnce(err(401, 'SESSION_EXPIRED'));
    await expect(apiFetch('/x')).rejects.toMatchObject({
      statusCode: 401,
      code: 'SESSION_EXPIRED',
    });
    expect(urls()).toEqual(['/api/x', '/api/auth/refresh']);
  });

  it('refresh network error → SESSION_EXPIRED and no retry', async () => {
    fetchMock
      .mockResolvedValueOnce(err(401, 'TOKEN_EXPIRED'))
      .mockRejectedValueOnce(new TypeError('down'));
    await expect(apiFetch('/x')).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('NOT_AUTHENTICATED → no refresh', async () => {
    fetchMock.mockResolvedValue(err(401, 'NOT_AUTHENTICATED'));
    await expect(apiFetch('/x')).rejects.toMatchObject({
      code: 'NOT_AUTHENTICATED',
    });
    expect(refreshCount()).toBe(0);
  });

  it('SESSION_EXPIRED from the API → no refresh', async () => {
    fetchMock.mockResolvedValue(err(401, 'SESSION_EXPIRED'));
    await expect(apiFetch('/x')).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    expect(refreshCount()).toBe(0);
  });

  it('three concurrent TOKEN_EXPIRED calls share exactly one refresh request', async () => {
    const seen = new Map<string, number>();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/auth/refresh') {
        await new Promise((r) => setTimeout(r, 20));
        return new Response(null, { status: 200 });
      }
      const n = (seen.get(url) ?? 0) + 1;
      seen.set(url, n);
      return n === 1 ? err(401, 'TOKEN_EXPIRED') : Response.json({ url });
    });
    const results = await Promise.all([
      apiFetch('/a'),
      apiFetch('/b'),
      apiFetch('/c'),
    ]);
    expect(results).toEqual([
      { url: '/api/a' },
      { url: '/api/b' },
      { url: '/api/c' },
    ]);
    expect(refreshCount()).toBe(1);
    expect([...seen.values()]).toEqual([2, 2, 2]);
  });

  it('a retry that is still 401 → error, no loop', async () => {
    fetchMock
      .mockResolvedValueOnce(err(401, 'TOKEN_EXPIRED'))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(err(401, 'TOKEN_EXPIRED'));
    await expect(apiFetch('/x')).rejects.toMatchObject({
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(refreshCount()).toBe(1);
  });

  it('sends a FormData body without content-type, and can retry it', async () => {
    const body = new FormData();
    body.set('file', 'x');
    fetchMock
      .mockResolvedValueOnce(err(401, 'TOKEN_EXPIRED'))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(Response.json({ ok: true }));
    await expect(
      apiFetch('/upload', { method: 'POST', body }),
    ).resolves.toEqual({ ok: true });
    for (const i of [0, 2]) {
      const init = fetchMock.mock.calls[i][1]!;
      expect(init.body).toBe(body);
      expect(new Headers(init.headers).has('content-type')).toBe(false);
    }
  });

  it('does not retry a one-shot stream body', async () => {
    fetchMock.mockResolvedValueOnce(err(401, 'TOKEN_EXPIRED'));
    const body = new ReadableStream();
    await expect(
      apiFetch('/x', { method: 'POST', body }),
    ).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('turns a thrown fetch into NETWORK_ERROR', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(apiFetch('/x')).rejects.toMatchObject({
      statusCode: 0,
      code: 'NETWORK_ERROR',
    });
  });
});
