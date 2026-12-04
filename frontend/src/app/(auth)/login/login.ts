// Browser-safe helpers for the login page (FE-11): messages, validation and where to go next.
import { ErrorCode, isApiError } from '@/lib/api/errors';
import type { Me } from '@/lib/api/types';
import { landingFor, safeNext } from '@/lib/routes';

/** The `reason` values loginUrl() and the proxy send (lib/routes.ts). */
const REASON_MESSAGES: Record<string, string> = {
  action: 'Log in to continue.',
  expired: 'Your session expired. Log in again.',
};

/** The banner text for `?reason=`, or null for a missing or unknown reason. */
export function reasonMessage(reason: string | null): string | null {
  if (reason === null || !Object.hasOwn(REASON_MESSAGES, reason)) return null;
  return REASON_MESSAGES[reason];
}

/** The same text for "no such email" and "wrong password" (ACC-04). */
export const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';
export const SUSPENDED_MESSAGE = 'Your account is suspended.';
export const LOCKED_FALLBACK_MESSAGE =
  'Too many failed login attempts. Try again later.';
export const NETWORK_MESSAGE =
  'Could not reach the server. Check your connection and try again.';
export const UNKNOWN_MESSAGE = 'Something went wrong. Please try again.';

/**
 * The form-level message for a failed login.
 * ACCOUNT_LOCKED: the backend puts the minutes left in its message (auth.md §4, ACC-05), so it is shown as sent.
 */
export function loginErrorMessage(error: unknown): string {
  if (!isApiError(error)) return UNKNOWN_MESSAGE;
  switch (error.code) {
    case ErrorCode.InvalidCredentials:
      return INVALID_CREDENTIALS_MESSAGE;
    case ErrorCode.AccountLocked:
      return error.message || LOCKED_FALLBACK_MESSAGE;
    case ErrorCode.AccountSuspended:
      return SUSPENDED_MESSAGE;
    case ErrorCode.NetworkError:
      return NETWORK_MESSAGE;
    default:
      return UNKNOWN_MESSAGE;
  }
}

export type LoginValues = { email: string; password: string };
export type LoginFieldErrors = Partial<Record<keyof LoginValues, string>>;

// UX only: the backend validates again (GEN-13). Login accepts any non-empty password (auth.md §4).
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin(values: LoginValues): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const email = values.email.trim();
  if (email === '') errors.email = 'Enter your email address.';
  else if (!EMAIL_SHAPE.test(email))
    errors.email = 'Enter a valid email address.';
  if (values.password === '') errors.password = 'Enter your password.';
  return errors;
}

/**
 * Where to go after a successful login: a forced password change first,
 * then a safe `next` (same-site relative path only, see safeNext), otherwise the role's landing page.
 */
export function destinationAfterLogin(
  user: Pick<Me, 'role' | 'mustChangePassword'>,
  next: string | null,
): string {
  if (user.mustChangePassword) return '/change-password';
  return safeNext(next) ?? landingFor(user.role);
}

/** Where an already logged-in user is sent instead of the form. */
export function destinationForLoggedIn(
  user: Pick<Me, 'role' | 'mustChangePassword'>,
): string {
  return user.mustChangePassword ? '/change-password' : landingFor(user.role);
}

/** The "Create account" link, keeping a safe `next` so the user returns afterwards (ACC-10). */
export function registerHref(next: string | null): string {
  const safe = safeNext(next);
  return safe ? `/register?next=${encodeURIComponent(safe)}` : '/register';
}
