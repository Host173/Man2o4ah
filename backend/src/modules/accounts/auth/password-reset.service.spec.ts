import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { vi } from 'vitest';
import { ErrorCode } from '../../../common/errors/error-codes.js';
import { clearCollections } from '../../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../../test/support/mongo-memory.js';
import { createTestApp } from '../../../../test/support/test-app.js';
import type { TestApp } from '../../../../test/support/test-app.js';
import { SmtpMailer } from '../../notifications/smtp-mailer.js';
import type { EmailMessage } from '../../notifications/smtp-mailer.js';
import { PasswordResetToken } from '../schemas/password-reset-token.schema.js';
import { Session } from '../schemas/session.schema.js';
import { User, UserRole, UserStatus } from '../schemas/user.schema.js';
import { PASSWORD_RESET_TTL_MS } from './auth.constants.js';
import {
  hashResetToken,
  PasswordResetService,
  passwordResetExpiresAt,
} from './password-reset.service.js';

const OLD = 'abcdefg1';
const NEW = 'hijklmn2';
const MINUTE = 60_000;
// In the future, so the TTL monitor (real clock) never removes test tokens.
const NOW = Date.UTC(2099, 0, 1, 9, 0, 0);

describe('passwordResetExpiresAt (unit, ACC-07)', () => {
  it('is exactly 30 minutes after the request', () => {
    expect(PASSWORD_RESET_TTL_MS).toBe(30 * MINUTE);
    expect(passwordResetExpiresAt(NOW)).toEqual(new Date(NOW + 30 * MINUTE));
  });
});

describe('hashResetToken (unit, ACC-07)', () => {
  it('is the hex SHA-256 of the token, never the token itself', () => {
    const token = 'some-token';
    expect(hashResetToken(token)).toBe(
      createHash('sha256').update(token).digest('hex'),
    );
    expect(hashResetToken(token)).not.toContain(token);
  });
});

describe('PasswordResetService (integration, ACC-07)', () => {
  let t: TestApp;
  let service: PasswordResetService;
  let users: Model<User>;
  let sessions: Model<Session>;
  let tokens: Model<PasswordResetToken>;
  const send = vi.fn<(message: EmailMessage) => Promise<void>>();

  beforeAll(async () => {
    t = await createTestApp({
      override: (b) => b.overrideProvider(SmtpMailer).useValue({ send }),
    });
    service = t.moduleRef.get(PasswordResetService);
    users = t.connection.model<User>(User.name);
    sessions = t.connection.model<Session>(Session.name);
    tokens = t.connection.model<PasswordResetToken>(PasswordResetToken.name);
  }, HOOK_TIMEOUT);

  afterAll(() => t.close(), HOOK_TIMEOUT);

  beforeEach(async () => {
    await clearCollections(t.connection);
    send.mockReset();
    send.mockResolvedValue(undefined);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(async () => {
    await service.onModuleDestroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function createUser(overrides: Partial<User> = {}) {
    return users.create({
      name: 'Aisha',
      email: `aisha.${new Types.ObjectId().toHexString()}@example.com`,
      passwordHash: await bcrypt.hash(OLD, 4),
      role: UserRole.USER,
      ...overrides,
    });
  }

  async function createSession(userId: Types.ObjectId) {
    return sessions.create({
      userId,
      refreshTokenHash: new Types.ObjectId().toHexString(),
      lastActivityAt: new Date(NOW),
      expiresAt: new Date(NOW + 30 * MINUTE),
      absoluteExpiresAt: new Date(NOW + 24 * 60 * MINUTE),
    });
  }

  /** The token in the link of the last email sent. */
  function lastEmailedToken(): string {
    const message = send.mock.lastCall?.[0];
    if (!message) throw new Error('No email was sent');
    const link = /https?:\/\/\S+/.exec(message.text)?.[0];
    if (!link) throw new Error('The email has no link');
    const token = new URL(link).searchParams.get('token');
    if (!token) throw new Error('The link has no token');
    return token;
  }

  async function requestToken(email: string): Promise<string> {
    await requestAndDrain(email);
    return lastEmailedToken();
  }

  async function requestAndDrain(email: string): Promise<void> {
    await service.requestReset(email);
    await service.onModuleDestroy();
  }

  const storedHash = async (id: Types.ObjectId) =>
    (await users.findById(id).select('+passwordHash').lean())?.passwordHash ??
    '';

  const invalidLink = {
    status: 400,
    response: {
      code: ErrorCode.ValidationFailed,
      details: [expect.objectContaining({ field: 'token' })],
    },
  };

  describe('requestReset', () => {
    it('emails an active account a link to the frontend reset page', async () => {
      const user = await createUser();

      await requestAndDrain(user.email);

      expect(send).toHaveBeenCalledTimes(1);
      const message = send.mock.calls[0][0];
      expect(message.to).toBe(user.email);
      expect(message.subject).toMatch(/reset/i);
      expect(message.text).toContain(
        'http://localhost:3000/reset-password?token=',
      );
      expect(message.text).toMatch(/30 minutes/);
      // 32 random bytes, base64url: 43 URL-safe characters.
      expect(lastEmailedToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });

    it('stores only the SHA-256 hash of the token, expiring 30 minutes from now', async () => {
      const user = await createUser();

      const token = await requestToken(user.email);

      const stored = await tokens.find({}).lean();
      expect(stored).toHaveLength(1);
      expect(stored[0].userId).toEqual(user._id);
      expect(stored[0].tokenHash).toBe(hashResetToken(token));
      expect(stored[0].expiresAt).toEqual(new Date(NOW + 30 * MINUTE));
      expect(JSON.stringify(stored)).not.toContain(token);
    });

    it('sends a different token every time', async () => {
      const user = await createUser();

      const first = await requestToken(user.email);
      const second = await requestToken(user.email);

      expect(second).not.toBe(first);
    });

    it('does nothing for an unknown email, without failing', async () => {
      await expect(
        requestAndDrain('nobody@example.com'),
      ).resolves.toBeUndefined();

      expect(send).not.toHaveBeenCalled();
      expect(await tokens.countDocuments()).toBe(0);
    });

    it.each([[UserStatus.SUSPENDED], [UserStatus.DEACTIVATED]])(
      'does nothing for a %s account, without failing',
      async (status) => {
        const user = await createUser({ status });

        await expect(requestAndDrain(user.email)).resolves.toBeUndefined();

        expect(send).not.toHaveBeenCalled();
        expect(await tokens.countDocuments()).toBe(0);
      },
    );

    it('a newer request replaces the older token: one token per account', async () => {
      const user = await createUser();
      const other = await createUser();

      await requestToken(user.email);
      await requestToken(other.email);
      const newest = await requestToken(user.email);

      const mine = await tokens.find({ userId: user._id }).lean();
      expect(mine).toHaveLength(1);
      expect(mine[0].tokenHash).toBe(hashResetToken(newest));
      expect(await tokens.countDocuments({ userId: other._id })).toBe(1);
    });

    it('a newer request restarts the 30 minutes', async () => {
      const user = await createUser();
      await requestToken(user.email);

      vi.setSystemTime(NOW + 20 * MINUTE);
      await requestToken(user.email);

      const stored = await tokens.findOne({ userId: user._id }).lean();
      expect(stored?.expiresAt).toEqual(new Date(NOW + 50 * MINUTE));
    });

    it('still resolves, and keeps the token, when the email cannot be sent', async () => {
      const user = await createUser();
      send.mockImplementation(async (message) => {
        throw new Error(`${message.to} ${message.text}`);
      });
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);

      await expect(requestAndDrain(user.email)).resolves.toBeUndefined();

      expect(await tokens.countDocuments({ userId: user._id })).toBe(1);
      expect(warn).toHaveBeenCalledTimes(1);
      const token = lastEmailedToken();
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain(token);
      expect(logged).not.toContain(user.email);
    });
  });

  describe('resetPassword', () => {
    it('stores a bcrypt hash (cost 12) of the new password; the old one stops working', async () => {
      const user = await createUser();
      const token = await requestToken(user.email);

      await service.resetPassword(token, NEW);

      const hash = await storedHash(user._id);
      expect(hash).toMatch(/^\$2b\$12\$/);
      expect(await bcrypt.compare(NEW, hash)).toBe(true);
      expect(await bcrypt.compare(OLD, hash)).toBe(false);
    });

    it('clears mustChangePassword, failedLoginAttempts and lockedUntil', async () => {
      const user = await createUser({
        mustChangePassword: true,
        failedLoginAttempts: 3,
        lockedUntil: new Date(NOW + 10 * MINUTE),
      });
      const token = await requestToken(user.email);

      await service.resetPassword(token, NEW);

      const stored = await users.findById(user._id).lean();
      expect(stored?.mustChangePassword).toBe(false);
      expect(stored?.failedLoginAttempts).toBe(0);
      expect(stored?.lockedUntil).toBeNull();
    });

    it("deletes all of the user's sessions but keeps other users' sessions", async () => {
      const user = await createUser();
      const other = await createUser();
      await createSession(user._id);
      await createSession(user._id);
      await createSession(other._id);
      const token = await requestToken(user.email);

      await service.resetPassword(token, NEW);

      expect(await sessions.countDocuments({ userId: user._id })).toBe(0);
      expect(await sessions.countDocuments({ userId: other._id })).toBe(1);
    });

    describe('expiry (30 minutes)', () => {
      it('accepts the link 1 ms before 30 minutes have passed', async () => {
        const user = await createUser();
        const token = await requestToken(user.email);

        vi.setSystemTime(NOW + 30 * MINUTE - 1);
        await service.resetPassword(token, NEW);

        expect(await bcrypt.compare(NEW, await storedHash(user._id))).toBe(
          true,
        );
      });

      it('rejects the link at exactly 30 minutes', async () => {
        const user = await createUser();
        const token = await requestToken(user.email);

        vi.setSystemTime(NOW + 30 * MINUTE);
        await expect(service.resetPassword(token, NEW)).rejects.toMatchObject(
          invalidLink,
        );

        expect(await bcrypt.compare(OLD, await storedHash(user._id))).toBe(
          true,
        );
      });

      it('rejects the link later than 30 minutes', async () => {
        const user = await createUser();
        const token = await requestToken(user.email);

        vi.setSystemTime(NOW + 2 * 60 * MINUTE);
        await expect(service.resetPassword(token, NEW)).rejects.toMatchObject(
          invalidLink,
        );
      });
    });

    describe('single use', () => {
      it('rejects a link that was already used, keeping the first new password', async () => {
        const user = await createUser();
        const token = await requestToken(user.email);
        await service.resetPassword(token, NEW);

        await expect(
          service.resetPassword(token, 'another123'),
        ).rejects.toMatchObject(invalidLink);

        expect(await bcrypt.compare(NEW, await storedHash(user._id))).toBe(
          true,
        );
        expect(await tokens.countDocuments()).toBe(0);
      });

      it('lets only one of two parallel resets with the same link succeed', async () => {
        const user = await createUser();
        const token = await requestToken(user.email);

        const results = await Promise.allSettled([
          service.resetPassword(token, NEW),
          service.resetPassword(token, 'another123'),
        ]);

        expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
        const rejected = results.find((r) => r.status === 'rejected');
        expect(rejected?.reason).toMatchObject(invalidLink);
      });
    });

    describe('superseded by a newer request', () => {
      it('rejects the older link and accepts the newer one', async () => {
        const user = await createUser();
        const older = await requestToken(user.email);
        const newer = await requestToken(user.email);

        await expect(service.resetPassword(older, NEW)).rejects.toMatchObject(
          invalidLink,
        );
        expect(await bcrypt.compare(OLD, await storedHash(user._id))).toBe(
          true,
        );

        await service.resetPassword(newer, NEW);
        expect(await bcrypt.compare(NEW, await storedHash(user._id))).toBe(
          true,
        );
      });
    });

    it('rejects an unknown token', async () => {
      await createUser();

      await expect(
        service.resetPassword('not-a-real-token', NEW),
      ).rejects.toMatchObject(invalidLink);
    });

    it.each([[UserStatus.SUSPENDED], [UserStatus.DEACTIVATED]])(
      'rejects the link when the account became %s after the request',
      async (status) => {
        const user = await createUser();
        const token = await requestToken(user.email);
        await users.updateOne({ _id: user._id }, { $set: { status } });

        await expect(service.resetPassword(token, NEW)).rejects.toMatchObject(
          invalidLink,
        );
        expect(await bcrypt.compare(OLD, await storedHash(user._id))).toBe(
          true,
        );
      },
    );
  });
});
