import 'server-only';
import { cookies } from 'next/headers';
import { backendUrl } from '../env';
import {
  assertPath,
  buildRequest,
  readResponse,
  send,
  timeoutSignal,
  type FetchInit,
} from './request';

/**
 * Per-user server code (Server Components, Server Actions, route handlers).
 * Forwards the incoming cookies, never caches, and does not refresh tokens: proxy.ts already did.
 */
export async function serverFetch<T>(
  path: string,
  init: FetchInit = {},
): Promise<T> {
  assertPath(path);
  const req = buildRequest(init);
  const headers = new Headers(req.headers);
  headers.set('cookie', (await cookies()).toString());
  const res = await send(`${backendUrl()}/api${path}`, {
    ...req,
    headers,
    cache: 'no-store',
    signal: timeoutSignal(init.signal),
  });
  return readResponse<T>(res);
}

/**
 * ISR/static public pages. Sends no cookies and never calls cookies()/headers(),
 * which would make the page dynamic (frontend.md §6).
 */
export async function publicFetch<T>(
  path: string,
  opts: { revalidate: number | false; tags?: string[] },
): Promise<T> {
  assertPath(path);
  const res = await send(`${backendUrl()}/api${path}`, {
    method: 'GET',
    cache: 'force-cache',
    next: { revalidate: opts.revalidate, tags: opts.tags },
    signal: timeoutSignal(),
  });
  return readResponse<T>(res);
}
