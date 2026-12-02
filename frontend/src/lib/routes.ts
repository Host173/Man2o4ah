// Browser-safe: roles, landing pages, the `next` rule and the public-route list. No server imports.
import type { Role } from './api/types';

export const ROLES = [
  'user',
  'admin',
  'airline_moderator',
  'hotel_moderator',
] as const;

// Type-level check: ROLES must equal the API's role enum, in both directions.
type Equals<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const rolesMatchApi: Equals<(typeof ROLES)[number], Role> = true;
void rolesMatchApi;

/** Where each role goes after login (auth.md §7). */
export const LANDING: Record<Role, string> = {
  user: '/',
  admin: '/admin',
  airline_moderator: '/moderator/airline',
  hotel_moderator: '/moderator/hotel',
};

export function landingFor(role: Role): string {
  return LANDING[role];
}

/** Areas only one role may open. The role backstop layouts enforce them on the server. */
export const ROLE_AREAS: Record<string, readonly Role[]> = {
  '/admin': ['admin'],
  '/moderator/airline': ['airline_moderator'],
  '/moderator/hotel': ['hotel_moderator'],
};

const AUTH_PAGES = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
]);

/**
 * Returns `value` only if it is a same-site relative path that is safe to redirect to after login,
 * and not an auth page (avoids loops). Otherwise null; callers fall back to landingFor(role).
 */
export function safeNext(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || value === '') return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (value.includes('\\')) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value, 'http://x');
  } catch {
    return null;
  }
  if (url.origin !== 'http://x') return null;
  // `/..//evil.com` normalises to `//evil.com`: unsafe for any consumer that normalises first.
  if (url.pathname.startsWith('//')) return null;
  const pathname =
    url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : url.pathname;
  if (AUTH_PAGES.has(pathname)) return null;
  return value;
}

/** `/login?next=…&reason=…`, omitting empty parts. `next` goes through safeNext. */
export function loginUrl(
  next?: string | null,
  reason?: 'expired' | 'action',
): string {
  const parts: string[] = [];
  const safe = safeNext(next);
  if (safe) parts.push(`next=${encodeURIComponent(safe)}`);
  if (reason) parts.push(`reason=${reason}`);
  return parts.length ? `/login?${parts.join('&')}` : '/login';
}

/**
 * Deny by default: the ONLY pages a guest may open. Every other path needs a session
 * (DECISIONS §20). Adding a public page means adding it here, on purpose.
 */
export const PUBLIC_ROUTES: readonly RegExp[] = [
  /^\/$/,
  /^\/flights$/,
  /^\/flights\/[^/]+$/,
  /^\/hotels$/,
  /^\/hotels\/[^/]+$/,
  /^\/explore$/,
  /^\/explore\/[^/]+$/,
  /^\/blog$/,
  /^\/blog\/(?!new$|mine$)[^/]+$/,
  /^\/authors\/[^/]+$/,
  /^\/(login|register|forgot-password|reset-password|legal)$/,
  /^\/dev\/components$/,
];

export function isPublicPath(pathname: string): boolean {
  const path =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;
  return PUBLIC_ROUTES.some((re) => re.test(path));
}
