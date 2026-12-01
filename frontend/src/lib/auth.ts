import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isApiError } from './api/errors';
import { serverFetch } from './api/server';
import type { Me, Role } from './api/types';
import { loginUrl, safeNext } from './routes';

/** The signed-in user, or null. 401 (any code) → null; anything else (backend down) rethrows. */
export async function fetchCurrentUser(): Promise<Me | null> {
  try {
    return await serverFetch<Me>('/auth/me');
  } catch (e) {
    if (isApiError(e) && e.statusCode === 401) return null;
    throw e;
  }
}

/** fetchCurrentUser, once per request (React cache). */
export const getCurrentUser = cache(fetchCurrentUser);

/** The path being rendered, as set by proxy.ts (x-current-path), made safe for `next`. */
export async function currentPath(): Promise<string> {
  return safeNext((await headers()).get('x-current-path')) ?? '/';
}

/**
 * Call at the top of every protected page.tsx (page-guards.test.ts checks it).
 * No user → login (the proxy already sent cookie-less guests there, so the session ended);
 * a forced password change → /change-password unless the page allows it.
 */
export async function requireUser(opts?: {
  allowPasswordChange?: boolean;
}): Promise<Me> {
  const me = await getCurrentUser();
  if (!me) redirect(loginUrl(await currentPath(), 'expired'));
  if (me.mustChangePassword && !opts?.allowPasswordChange)
    redirect('/change-password');
  return me;
}

/** requireUser, then the role must be listed (none listed = any role). Wrong role → /no-access (FE-50). */
export async function requireRole(...roles: Role[]): Promise<Me> {
  const me = await requireUser();
  if (roles.length && !roles.includes(me.role)) redirect('/no-access');
  return me;
}
