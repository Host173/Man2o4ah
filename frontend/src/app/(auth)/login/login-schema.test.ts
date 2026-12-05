import { describe, expect, it } from 'vitest';
import { loginSchema } from '@/lib/validation/auth';

function errors(values: { email: string; password: string }) {
  const result = loginSchema.safeParse(values);
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.map((issue) => [issue.path[0], issue.message]),
  );
}

describe('loginSchema', () => {
  it('accepts an email and any non-empty password, trimming the email', () => {
    expect(
      loginSchema.parse({ email: ' sara@example.com ', password: 'x' }),
    ).toEqual({ email: 'sara@example.com', password: 'x' });
  });

  it('asks for missing values', () => {
    expect(errors({ email: '  ', password: '' })).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    });
  });

  it.each(['jos\u00e9@example.com', '"sara smith"@example.com'])(
    'accepts the backend-valid email %j',
    (email) => {
      expect(loginSchema.parse({ email: ` ${email} `, password: 'x' })).toEqual(
        {
          email,
          password: 'x',
        },
      );
    },
  );

  it.each(['sara', 'sara@', 'sara@example', '@example.com'])(
    'rejects the malformed email %j',
    (email) => {
      expect(errors({ email, password: 'x' })).toEqual({
        email: 'Enter a valid email address.',
      });
    },
  );

  it('keeps a password with spaces as typed', () => {
    expect(
      loginSchema.parse({ email: 'sara@example.com', password: ' a b ' })
        .password,
    ).toBe(' a b ');
  });
});
