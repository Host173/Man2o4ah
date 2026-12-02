import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ForgotPasswordDto } from './forgot-password.dto.js';
import { ResetPasswordDto } from './reset-password.dto.js';

/** Runs the same steps as the global ValidationPipe: transform, then validate. */
async function check<T extends object>(
  type: new () => T,
  body: Record<string, unknown>,
) {
  const dto = plainToInstance(type, body);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, fields: errors.map((e) => e.property) };
}

describe('ForgotPasswordDto (ACC-07)', () => {
  it('trims and lowercases the email, like registration and login', async () => {
    const { dto, fields } = await check(ForgotPasswordDto, {
      email: '  Aisha@Example.COM ',
    });
    expect(fields).toEqual([]);
    expect(dto.email).toBe('aisha@example.com');
  });

  it.each([
    ['missing', undefined],
    ['not an email', 'aisha'],
    ['not a string', 42],
  ])('rejects an email that is %s', async (_case, email) => {
    expect((await check(ForgotPasswordDto, { email })).fields).toEqual([
      'email',
    ]);
  });

  it('rejects unknown fields', async () => {
    expect(
      (await check(ForgotPasswordDto, { email: 'a@example.com', role: 'x' }))
        .fields,
    ).toEqual(['role']);
  });
});

describe('ResetPasswordDto (ACC-07)', () => {
  const valid = { token: 'a'.repeat(43), newPassword: 'hijklmn2' };

  it('accepts a valid body', async () => {
    expect((await check(ResetPasswordDto, valid)).fields).toEqual([]);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['longer than 200 characters', 'a'.repeat(201)],
    ['not a string', 42],
  ])('rejects a token that is %s', async (_case, token) => {
    expect((await check(ResetPasswordDto, { ...valid, token })).fields).toEqual(
      ['token'],
    );
  });

  it.each([
    ['7 characters', 'abcdef1'],
    ['73 characters', `${'a'.repeat(72)}1`],
    ['letters only', 'abcdefgh'],
    ['digits only', '12345678'],
    ['missing', undefined],
  ])(
    'rejects a new password that is %s (the ACC-01 rule)',
    async (_case, newPassword) => {
      expect(
        (await check(ResetPasswordDto, { ...valid, newPassword })).fields,
      ).toEqual(['newPassword']);
    },
  );
});
