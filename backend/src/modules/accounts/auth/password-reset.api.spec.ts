import bcrypt from 'bcrypt';
import { Logger } from '@nestjs/common';
import type { Model } from 'mongoose';
import { vi } from 'vitest';
import { ErrorCode } from '../../../common/errors/error-codes.js';
import { loginAs } from '../../../../test/support/auth.js';
import { clearCollections } from '../../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../../test/support/mongo-memory.js';
import { createTestApp } from '../../../../test/support/test-app.js';
import type { TestApp } from '../../../../test/support/test-app.js';
import { SmtpMailer } from '../../notifications/smtp-mailer.js';
import type { EmailMessage } from '../../notifications/smtp-mailer.js';
import { PasswordResetToken } from '../schemas/password-reset-token.schema.js';
import { User, UserRole, UserStatus } from '../schemas/user.schema.js';
import { AuthController } from './auth.controller.js';
import { PasswordResetService } from './password-reset.service.js';

const FORGOT = '/api/auth/forgot-password';
const RESET = '/api/auth/reset-password';
const OLD = 'abcdefg1';
const NEW = 'hijklmn2';
const MINUTE = 60_000;

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('POST /api/auth/forgot-password and /reset-password (API, ACC-07)', () => {
  let t: TestApp;
  let users: Model<User>;
  let tokens: Model<PasswordResetToken>;
  let resets: PasswordResetService;
  const send = vi.fn<(message: EmailMessage) => Promise<void>>();

  beforeAll(async () => {
    t = await createTestApp({
      override: (b) => b.overrideProvider(SmtpMailer).useValue({ send }),
    });
    users = t.connection.model<User>(User.name);
    tokens = t.connection.model<PasswordResetToken>(PasswordResetToken.name);
    resets = t.moduleRef.get(PasswordResetService);
  }, HOOK_TIMEOUT);

  afterAll(() => t.close(), HOOK_TIMEOUT);

  beforeEach(async () => {
    await clearCollections(t.connection);
    send.mockReset();
    send.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    await resets.onModuleDestroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** A logged-in account whose password really is OLD (low cost: tests only). */
  async function account(status: UserStatus = UserStatus.ACTIVE) {
    const u = await loginAs(t.connection, UserRole.USER, { status });
    await users.updateOne(
      { _id: u.id },
      { $set: { passwordHash: await bcrypt.hash(OLD, 4) } },
    );
    const stored = await users.findById(u.id).lean();
    if (!stored) throw new Error('The test account is missing');
    return { ...u, email: stored.email };
  }

  /** Asks for a link through the API and returns the token from the email. */
  async function requestToken(email: string): Promise<string> {
    const res = await t.http().post(FORGOT).send({ email });
    expect(res.status).toBe(204);
    await resets.onModuleDestroy();
    const message = send.mock.lastCall?.[0];
    const link = message && /https?:\/\/\S+/.exec(message.text)?.[0];
    const token = link && new URL(link).searchParams.get('token');
    if (!token) throw new Error('No reset link was emailed');
    return token;
  }

  const login = (email: string, password: string) =>
    t.http().post('/api/auth/login').send({ email, password });

  const expectInvalidLink = (res: {
    status: number;
    body: Record<string, unknown>;
  }) => {
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: ErrorCode.ValidationFailed,
      details: [
        {
          field: 'token',
          message: expect.stringMatching(/invalid or has expired/i),
        },
      ],
    });
  };

  describe('POST /api/auth/forgot-password', () => {
    it('keeps newer requests behind unfinished earlier work for the same account', async () => {
      const u = await account();
      const writing = deferred();
      const release = deferred();
      send.mockRejectedValueOnce(new Error('SMTP temporarily unavailable'));
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      const lookup = vi.spyOn(users, 'findOne');
      const update = tokens.collection.updateOne.bind(tokens.collection);
      vi.spyOn(tokens.collection, 'updateOne').mockImplementationOnce(
        async (...args) => {
          writing.resolve();
          await release.promise;
          return update(...args);
        },
      );

      try {
        await t.http().post(FORGOT).send({ email: u.email }).expect(204);
        await writing.promise;
        await t.http().post(FORGOT).send({ email: u.email }).expect(204);

        // The second accepted request must not overtake the blocked first one.
        expect(lookup).toHaveBeenCalledTimes(1);
        expect(send).not.toHaveBeenCalled();
      } finally {
        release.resolve();
        await resets.onModuleDestroy();
      }

      expect(send).toHaveBeenCalledTimes(2);
      expect(warn).toHaveBeenCalledTimes(1);
      const links = send.mock.calls.map(([message]) => {
        const link = /https?:\/\/\S+/.exec(message.text)?.[0];
        if (!link) throw new Error('No reset link was emailed');
        return new URL(link).searchParams.get('token');
      });
      expectInvalidLink(
        await t.http().post(RESET).send({ token: links[0], newPassword: NEW }),
      );
      await t
        .http()
        .post(RESET)
        .send({ token: links[1], newPassword: NEW })
        .expect(204);
    });

    it('returns HTTP 204 for known and unknown emails while a token write is blocked', async () => {
      const u = await account();
      const writing = deferred();
      const release = deferred();
      const update = tokens.collection.updateOne.bind(tokens.collection);
      let completed = false;
      let drained = false;
      let draining: Promise<void> | undefined;
      vi.spyOn(tokens.collection, 'updateOne').mockImplementationOnce(
        async (...args) => {
          writing.resolve();
          await release.promise;
          const result = await update(...args);
          completed = true;
          return result;
        },
      );

      try {
        const known = await t.http().post(FORGOT).send({ email: u.email });
        await writing.promise;
        draining = resets.onModuleDestroy().then(() => {
          drained = true;
        });
        const unknown = await t
          .http()
          .post(FORGOT)
          .send({ email: 'unknown@example.com' });

        expect(known.status).toBe(204);
        expect(unknown.status).toBe(204);
        expect(unknown.text).toBe(known.text);
        expect(completed).toBe(false);
        expect(drained).toBe(false);
        expect(send).not.toHaveBeenCalled();
      } finally {
        release.resolve();
        await draining;
        await resets.onModuleDestroy();
      }
      expect(completed).toBe(true);
      expect(drained).toBe(true);
      expect(send).toHaveBeenCalledTimes(1);
    });

    it('acknowledges HTTP requests while SMTP is pending and privately logs its failure', async () => {
      const u = await account();
      const sending = deferred();
      const release = deferred();
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      send.mockImplementationOnce(async (message) => {
        sending.resolve();
        await release.promise;
        throw new Error(`${message.to} ${message.text}`);
      });

      try {
        const known = await t.http().post(FORGOT).send({ email: u.email });
        await sending.promise;
        const unknown = await t
          .http()
          .post(FORGOT)
          .send({ email: 'unknown@example.com' });
        expect(known.status).toBe(204);
        expect(unknown.status).toBe(204);
        expect(unknown.text).toBe(known.text);
        expect(warn).not.toHaveBeenCalled();
      } finally {
        release.resolve();
        await resets.onModuleDestroy();
      }

      expect(warn).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain(u.email);
      expect(logged).not.toContain(send.mock.calls[0][0].text);
      expect(await tokens.countDocuments()).toBe(1);
    });

    it('acknowledges at the real controller boundary before account-dependent persistence', async () => {
      const u = await account();
      const writing = deferred();
      const release = deferred();
      const mailed = deferred();
      send.mockImplementationOnce(async () => mailed.resolve());
      const update = tokens.collection.updateOne.bind(tokens.collection);
      vi.spyOn(tokens.collection, 'updateOne').mockImplementationOnce(
        async (...args) => {
          writing.resolve();
          await release.promise;
          return update(...args);
        },
      );
      const acknowledgement = t.moduleRef
        .get(AuthController)
        .forgotPassword({ email: u.email });

      try {
        expect(
          await Promise.race([
            acknowledgement.then(() => 'acknowledged'),
            writing.promise.then(() => 'waiting for token persistence'),
          ]),
        ).toBe('acknowledged');
      } finally {
        release.resolve();
        await acknowledgement;
        await mailed.promise;
      }
    });

    it.each(['lookup', 'persistence'] as const)(
      'answers 204 and privately logs a downstream %s failure',
      async (stage) => {
        const u = await account();
        const warned = deferred();
        const warn = vi
          .spyOn(Logger.prototype, 'warn')
          .mockImplementation(() => warned.resolve());
        const sensitive = `${u.email} secret-reset-token database-detail`;
        if (stage === 'lookup') {
          vi.spyOn(users.collection, 'findOne').mockRejectedValueOnce(
            new Error(sensitive),
          );
        } else {
          vi.spyOn(tokens.collection, 'updateOne').mockRejectedValueOnce(
            new Error(sensitive),
          );
        }

        const response = await t.http().post(FORGOT).send({ email: u.email });

        expect(response.status).toBe(204);
        await warned.promise;
        expect(warn).toHaveBeenCalledTimes(1);
        const logged = JSON.stringify(warn.mock.calls);
        expect(logged).not.toContain(u.email);
        expect(logged).not.toContain('secret-reset-token');
        expect(logged).not.toContain('database-detail');
        expect(send).not.toHaveBeenCalled();
        expect(await tokens.countDocuments()).toBe(0);
      },
    );

    it('204 without logging in; emails a reset link to the account', async () => {
      const u = await account();

      const res = await t.http().post(FORGOT).send({ email: u.email });

      expect(res.status).toBe(204);
      expect(res.body).toEqual({});
      await resets.onModuleDestroy();
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0][0].to).toBe(u.email);
      expect(send.mock.calls[0][0].text).toContain(
        'http://localhost:3000/reset-password?token=',
      );
    });

    it('matches the email whatever its case or surrounding spaces', async () => {
      const u = await account();

      const res = await t
        .http()
        .post(FORGOT)
        .send({ email: `  ${u.email.toUpperCase()} ` });

      expect(res.status).toBe(204);
      await resets.onModuleDestroy();
      expect(send).toHaveBeenCalledTimes(1);
    });

    it('gives an unknown email exactly the same response as a known one', async () => {
      const u = await account();

      const known = await t.http().post(FORGOT).send({ email: u.email });
      const unknown = await t
        .http()
        .post(FORGOT)
        .send({ email: 'nobody@example.com' });

      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body);
      expect(unknown.text).toBe(known.text);
      await resets.onModuleDestroy();
      expect(send).toHaveBeenCalledTimes(1);
    });

    it.each([[UserStatus.SUSPENDED], [UserStatus.DEACTIVATED]])(
      'answers 204 for a %s account but sends nothing',
      async (status) => {
        const u = await account(status);

        const res = await t.http().post(FORGOT).send({ email: u.email });

        expect(res.status).toBe(204);
        await resets.onModuleDestroy();
        expect(send).not.toHaveBeenCalled();
        expect(await tokens.countDocuments()).toBe(0);
      },
    );

    it('answers 204 even when the email cannot be sent', async () => {
      const u = await account();
      send.mockRejectedValue(new Error('SMTP delivery is disabled'));

      const res = await t.http().post(FORGOT).send({ email: u.email });

      expect(res.status).toBe(204);
    });

    it.each([
      ['missing', {}],
      ['not an email', { email: 'not-an-email' }],
      ['not a string', { email: 42 }],
    ])('400 VALIDATION_FAILED on email when it is %s', async (_, body) => {
      const res = await t.http().post(FORGOT).send(body);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: ErrorCode.ValidationFailed });
      expect(res.body.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'email' })]),
      );
      expect(send).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/reset-password', () => {
    it('204 without logging in; the new password logs in and the old one no longer does', async () => {
      const u = await account();
      const token = await requestToken(u.email);

      const res = await t.http().post(RESET).send({ token, newPassword: NEW });

      expect(res.status).toBe(204);
      expect((await login(u.email, NEW)).status).toBe(200);
      expect((await login(u.email, OLD)).status).toBe(401);
    });

    it('logs the account out everywhere and clears both auth cookies', async () => {
      const u = await account();
      const token = await requestToken(u.email);

      const res = await t
        .http()
        .post(RESET)
        .set('Cookie', u.cookie)
        .send({ token, newPassword: NEW });

      expect(res.status).toBe(204);
      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies.join(';')).toMatch(/access_token=;/);
      expect(cookies.join(';')).toMatch(/refresh_token=;/);
      const me = await t.http().get('/api/auth/me').set('Cookie', u.cookie);
      expect(me.status).toBe(401);
    });

    it('400 on token for a link that was already used', async () => {
      const u = await account();
      const token = await requestToken(u.email);
      await t.http().post(RESET).send({ token, newPassword: NEW });

      const res = await t
        .http()
        .post(RESET)
        .send({ token, newPassword: 'another123' });

      expectInvalidLink(res);
      expect((await login(u.email, NEW)).status).toBe(200);
    });

    it('400 on token for a link older than 30 minutes', async () => {
      const u = await account();
      vi.useFakeTimers({ toFake: ['Date'] });
      const now = Date.now();
      const token = await requestToken(u.email);

      vi.setSystemTime(now + 30 * MINUTE);
      const res = await t.http().post(RESET).send({ token, newPassword: NEW });

      expectInvalidLink(res);
    });

    it('400 on token for a link replaced by a newer request; the newer one works', async () => {
      const u = await account();
      const older = await requestToken(u.email);
      const newer = await requestToken(u.email);

      expectInvalidLink(
        await t.http().post(RESET).send({ token: older, newPassword: NEW }),
      );
      expect(
        (await t.http().post(RESET).send({ token: newer, newPassword: NEW }))
          .status,
      ).toBe(204);
    });

    it('400 on token for an unknown token, and never echoes it', async () => {
      const token = 'x'.repeat(43);

      const res = await t.http().post(RESET).send({ token, newPassword: NEW });

      expectInvalidLink(res);
      expect(res.text).not.toContain(token);
    });

    it('400 on newPassword when it breaks the password rule; the link stays usable', async () => {
      const u = await account();
      const token = await requestToken(u.email);

      const res = await t
        .http()
        .post(RESET)
        .send({ token, newPassword: 'short' });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: ErrorCode.ValidationFailed });
      expect(res.body.details).toEqual([
        expect.objectContaining({ field: 'newPassword' }),
      ]);
      expect(
        (await t.http().post(RESET).send({ token, newPassword: NEW })).status,
      ).toBe(204);
    });

    it.each([
      ['missing', { newPassword: NEW }],
      ['empty', { token: '', newPassword: NEW }],
      ['too long', { token: 'x'.repeat(201), newPassword: NEW }],
    ])('400 on token when it is %s', async (_, body) => {
      const res = await t.http().post(RESET).send(body);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: ErrorCode.ValidationFailed });
      expect(res.body.details).toEqual([
        expect.objectContaining({ field: 'token' }),
      ]);
    });
  });
});
