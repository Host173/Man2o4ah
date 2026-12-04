import { describe, expect, it } from 'vitest';
import { ApiError, ErrorCode } from '@/lib/api/errors';
import { LANDING, ROLES } from '@/lib/routes';
import {
  INVALID_CREDENTIALS_MESSAGE,
  LOCKED_FALLBACK_MESSAGE,
  NETWORK_MESSAGE,
  SUSPENDED_MESSAGE,
  UNKNOWN_MESSAGE,
  destinationAfterLogin,
  destinationForLoggedIn,
  loginErrorMessage,
  reasonMessage,
  registerHref,
  validateLogin,
} from './login';

function apiError(code: string, message = 'from the server', statusCode = 401) {
  return new ApiError({ statusCode, code, message });
}

// Values a hostile link could put in `next`. None may be followed.
const UNSAFE_NEXT = [
  'https://evil.com',
  'http://evil.com/bookings',
  '//evil.com',
  '///evil.com',
  '/\\evil.com',
  '\\\\evil.com',
  'javascript:alert(1)',
  'JavaScript:alert(1)',
  '%2F%2Fevil.com',
  'evil.com',
  '/..//evil.com',
  '/\tevil',
  '/login',
  '/register?next=/bookings',
  '',
];

describe('reasonMessage', () => {
  it('shows a banner for each reason the app sends', () => {
    expect(reasonMessage('action')).toBe('Log in to continue.');
    expect(reasonMessage('expired')).toBe(
      'Your session expired. Log in again.',
    );
  });

  it('shows nothing for a missing or unknown reason', () => {
    expect(reasonMessage(null)).toBeNull();
    expect(reasonMessage('')).toBeNull();
    expect(reasonMessage('toString')).toBeNull();
    expect(reasonMessage('<b>hi</b>')).toBeNull();
  });
});

describe('loginErrorMessage', () => {
  it('gives one generic message for wrong credentials (ACC-04)', () => {
    expect(
      loginErrorMessage(apiError(ErrorCode.InvalidCredentials, 'No such user')),
    ).toBe(INVALID_CREDENTIALS_MESSAGE);
  });

  it('shows the backend lockout message with the minutes left (ACC-05)', () => {
    const message = 'Too many failed login attempts. Try again in 12 minutes.';
    expect(loginErrorMessage(apiError(ErrorCode.AccountLocked, message))).toBe(
      message,
    );
  });

  it('falls back to a generic lockout message when the backend sends none', () => {
    expect(loginErrorMessage(apiError(ErrorCode.AccountLocked, ''))).toBe(
      LOCKED_FALLBACK_MESSAGE,
    );
  });

  it('has a separate message for a suspended account (ACC-04)', () => {
    expect(
      loginErrorMessage(apiError(ErrorCode.AccountSuspended, 'x', 403)),
    ).toBe(SUSPENDED_MESSAGE);
  });

  it('explains network failures and anything else without details', () => {
    expect(loginErrorMessage(ApiError.network(new Error('offline')))).toBe(
      NETWORK_MESSAGE,
    );
    expect(
      loginErrorMessage(apiError(ErrorCode.InternalError, 'stack', 500)),
    ).toBe(UNKNOWN_MESSAGE);
    expect(loginErrorMessage(new Error('boom'))).toBe(UNKNOWN_MESSAGE);
  });
});

describe('validateLogin', () => {
  it('accepts an email and any non-empty password', () => {
    expect(
      validateLogin({ email: ' sara@example.com ', password: 'x' }),
    ).toEqual({});
  });

  it('asks for missing values', () => {
    expect(validateLogin({ email: '  ', password: '' })).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    });
  });

  it('rejects an email without an @ or a domain', () => {
    expect(validateLogin({ email: 'sara', password: 'x' }).email).toBe(
      'Enter a valid email address.',
    );
    expect(validateLogin({ email: 'sara@example', password: 'x' }).email).toBe(
      'Enter a valid email address.',
    );
  });
});

describe('destinationAfterLogin', () => {
  it.each(ROLES)('sends a %s without next to their landing page', (role) => {
    expect(
      destinationAfterLogin({ role, mustChangePassword: false }, null),
    ).toBe(LANDING[role]);
  });

  it('follows a same-site relative next, keeping its query', () => {
    expect(
      destinationAfterLogin(
        { role: 'user', mustChangePassword: false },
        '/flights/abc?cabin=economy',
      ),
    ).toBe('/flights/abc?cabin=economy');
  });

  it.each(UNSAFE_NEXT)('ignores next=%j and uses the landing page', (next) => {
    expect(
      destinationAfterLogin({ role: 'admin', mustChangePassword: false }, next),
    ).toBe('/admin');
  });

  it('never leaves the site, even for a value that is still percent-encoded', () => {
    // searchParams.get() already decoded once; what is left is a literal path on this origin.
    for (const next of [...UNSAFE_NEXT, '/%5Cevil.com', '/%2F%2Fevil.com']) {
      const target = destinationAfterLogin(
        { role: 'user', mustChangePassword: false },
        next,
      );
      expect(target.startsWith('/') && !target.startsWith('//')).toBe(true);
      expect(new URL(target, 'http://site.test').origin).toBe(
        'http://site.test',
      );
    }
  });

  it('sends a forced password change to /change-password before next', () => {
    expect(
      destinationAfterLogin(
        { role: 'hotel_moderator', mustChangePassword: true },
        '/bookings',
      ),
    ).toBe('/change-password');
  });
});

describe('destinationForLoggedIn', () => {
  it('sends a logged-in user to their landing page, or to change the password', () => {
    expect(
      destinationForLoggedIn({
        role: 'airline_moderator',
        mustChangePassword: false,
      }),
    ).toBe('/moderator/airline');
    expect(
      destinationForLoggedIn({ role: 'user', mustChangePassword: true }),
    ).toBe('/change-password');
  });
});

describe('registerHref', () => {
  it('keeps a safe next, encoded', () => {
    expect(registerHref('/blog/abc?tab=comments')).toBe(
      '/register?next=%2Fblog%2Fabc%3Ftab%3Dcomments',
    );
  });

  it('drops a missing or unsafe next', () => {
    expect(registerHref(null)).toBe('/register');
    expect(registerHref('https://evil.com')).toBe('/register');
    expect(registerHref('//evil.com')).toBe('/register');
  });
});
