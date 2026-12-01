import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Model } from 'mongoose';
import { loginAs } from '../../../../test/support/auth.js';
import { clearCollections } from '../../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../../test/support/mongo-memory.js';
import {
  createTestApp,
  type TestApp,
} from '../../../../test/support/test-app.js';
import { SMTP_CONFIG } from '../../../config/smtp-config.js';
import { EmailDeliveryService } from '../../notifications/email-delivery.service.js';
import { EmailDeliveryWorker } from '../../notifications/email-delivery.worker.js';
import { EmailRecipientRegistry } from '../../notifications/ports/email-recipient.registry.js';
import { EmailDelivery } from '../../notifications/schemas/email-delivery.schema.js';
import {
  SmtpDeliveryError,
  SmtpMailer,
  type EmailMessage,
} from '../../notifications/smtp-mailer.js';
import { User } from '../schemas/user.schema.js';
import { AccountsService } from '../accounts.service.js';

const registration = {
  name: 'Traveler',
  email: 'traveler@example.test',
  password: 'travel123',
  acceptTerms: true,
};

describe('Email verification (ACC-02, API)', () => {
  let t: TestApp;
  let users: Model<User>;
  let deliveries: Model<EmailDelivery>;
  let worker: EmailDeliveryWorker;
  const send = vi.fn<(message: EmailMessage) => Promise<void>>();

  beforeAll(async () => {
    t = await createTestApp({
      override: (b) =>
        b
          .overrideProvider(SMTP_CONFIG)
          .useValue({ enabled: true })
          .overrideProvider(SmtpMailer)
          .useValue({ send }),
    });
    users = t.connection.model<User>(User.name);
    deliveries = t.connection.model<EmailDelivery>(EmailDelivery.name);
    worker = t.moduleRef.get(EmailDeliveryWorker);
  }, HOOK_TIMEOUT);
  beforeEach(async () => {
    await clearCollections(t.connection);
    send.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => t.close(), HOOK_TIMEOUT);

  async function registerAndDeliver(): Promise<URL> {
    await t.http().post('/api/auth/register').send(registration).expect(201);
    await worker.processDue();
    expect(send).toHaveBeenCalledTimes(1);
    const text = send.mock.calls[0][0].text;
    const link = text.split('\n').find((line) => line.startsWith('http'));
    if (!link) throw new Error('Verification email has no link');
    return new URL(link);
  }

  it('queues registration atomically, emails the link and consumes it without logging in', async () => {
    const before = Date.now();
    const link = await registerAndDeliver();
    const user = await users
      .findOne()
      .select('+emailVerificationId +emailVerificationExpiresAt')
      .lean();
    expect(user?.emailVerifiedAt).toBeNull();
    expect(user?.emailVerificationExpiresAt?.getTime()).toBeGreaterThanOrEqual(
      before + 86_400_000,
    );
    expect(user?.emailVerificationExpiresAt?.getTime()).toBeLessThanOrEqual(
      Date.now() + 86_400_000,
    );
    expect(send.mock.calls[0][0]).toMatchObject({
      to: registration.email,
      subject: 'Verify your email',
    });
    expect(JSON.stringify(await deliveries.find().lean())).not.toContain(
      link.searchParams.get('token'),
    );
    const accounts = t.moduleRef.get(AccountsService);
    await expect(
      accounts.assertEmailVerified(user!._id.toString()),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'EMAIL_NOT_VERIFIED' },
    });

    const response = await t
      .http()
      .get(`${link.pathname}${link.search}`)
      .expect(204);
    expect(response.headers['set-cookie']).toBeUndefined();
    const verified = await users
      .findById(user!._id)
      .select('+emailVerificationId +emailVerificationExpiresAt')
      .lean();
    expect(verified?.emailVerifiedAt).toBeInstanceOf(Date);
    expect(verified?.emailVerificationId).toBeUndefined();
    expect(verified?.emailVerificationExpiresAt).toBeUndefined();
    await expect(
      accounts.assertEmailVerified(user!._id.toString()),
    ).resolves.toBeUndefined();
    const reused = await t
      .http()
      .get(`${link.pathname}${link.search}`)
      .expect(400);
    expect(reused.body.code).toBe('INVALID_VERIFICATION_LINK');
  });

  it('allows exactly one concurrent verification to consume a link', async () => {
    const link = await registerAndDeliver();
    const results = await Promise.allSettled([
      t.http().get(`${link.pathname}${link.search}`),
      t.http().get(`${link.pathname}${link.search}`),
    ]);
    expect(results.every((result) => result.status === 'fulfilled')).toBe(true);
    const statuses = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value.status] : [],
    );
    expect(statuses.sort((a, b) => a - b)).toEqual([204, 400]);
    expect(
      await users.countDocuments({ emailVerifiedAt: { $type: 'date' } }),
    ).toBe(1);
  });

  it('rejects a forged signature and an expired link without verifying', async () => {
    const link = await registerAndDeliver();
    const token = link.searchParams.get('token')!;
    const forged = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;
    const invalid = await t
      .http()
      .get('/api/auth/verify-email')
      .query({ token: forged })
      .expect(400);
    expect(invalid.body.code).toBe('INVALID_VERIFICATION_LINK');
    await users.updateOne(
      {},
      { $set: { emailVerificationExpiresAt: new Date() } },
    );
    const expired = await t
      .http()
      .get(`${link.pathname}${link.search}`)
      .expect(400);
    expect(expired.body.code).toBe('INVALID_VERIFICATION_LINK');
    expect((await users.findOne().lean())?.emailVerifiedAt).toBeNull();
  });

  it.each([
    [-1, 204],
    [0, 400],
  ])(
    'enforces expiry at the exact 24-hour boundary (%i ms)',
    async (offset, status) => {
      const link = await registerAndDeliver();
      const user = await users
        .findOne()
        .select('+emailVerificationExpiresAt')
        .lean();
      if (!user?.emailVerificationExpiresAt)
        throw new Error('Missing verification deadline');
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        vi.setSystemTime(
          new Date(user.emailVerificationExpiresAt.getTime() + offset),
        );
        const result = await t
          .http()
          .get(`${link.pathname}${link.search}`)
          .expect(status);
        if (status === 400)
          expect(result.body.code).toBe('INVALID_VERIFICATION_LINK');
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('resend invalidates older links and sends a new single-use link', async () => {
    const old = await registerAndDeliver();
    await t
      .http()
      .post('/api/auth/resend-verification')
      .send({ email: ' TRAVELER@EXAMPLE.TEST ' })
      .expect(204);
    await worker.processDue();
    expect(send).toHaveBeenCalledTimes(2);
    const text = send.mock.calls[1][0].text;
    const link = new URL(
      text.split('\n').find((line) => line.startsWith('http'))!,
    );
    const replaced = await t
      .http()
      .get(`${old.pathname}${old.search}`)
      .expect(400);
    expect(replaced.body.code).toBe('INVALID_VERIFICATION_LINK');
    await t.http().get(`${link.pathname}${link.search}`).expect(204);
  });

  it('does not send replaced or used queued links', async () => {
    await t.http().post('/api/auth/register').send(registration).expect(201);
    await t
      .http()
      .post('/api/auth/resend-verification')
      .send({ email: registration.email })
      .expect(204);
    await worker.processDue();
    expect(send).toHaveBeenCalledTimes(1);
    expect(
      await deliveries.countDocuments({
        lastError: 'verification_obsolete',
        status: 'failed',
      }),
    ).toBe(1);
    expect(await deliveries.countDocuments({ status: 'sent' })).toBe(1);
  });

  it('retries a transient SMTP failure without generating a different token', async () => {
    await t.http().post('/api/auth/register').send(registration).expect(201);
    send.mockRejectedValueOnce(new SmtpDeliveryError('smtp_transient'));
    await worker.processDue();
    expect(
      await deliveries.countDocuments({ status: 'pending', attempts: 1 }),
    ).toBe(1);
    await deliveries.updateOne({}, { $set: { nextAttemptAt: new Date() } });
    await worker.processDue();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].text).toBe(send.mock.calls[0][0].text);
    expect(
      await deliveries.countDocuments({ status: 'sent', attempts: 2 }),
    ).toBe(1);
  });

  it('does not disclose unknown, verified, legacy or deactivated accounts on resend', async () => {
    const legacy = await loginAs(t.connection, 'user');
    await t
      .http()
      .post('/api/auth/resend-verification')
      .send({ email: 'unknown@example.test' })
      .expect(204);
    const user = await users.findById(legacy.id).lean();
    await t
      .http()
      .post('/api/auth/resend-verification')
      .send({ email: user!.email })
      .expect(204);
    await users.updateOne(
      { _id: legacy.id },
      { $set: { emailVerifiedAt: new Date() } },
    );
    await t
      .http()
      .post('/api/auth/resend-verification')
      .send({ email: user!.email })
      .expect(204);
    await users.updateOne(
      { _id: legacy.id },
      { $set: { emailVerifiedAt: null, status: 'deactivated' } },
    );
    await t
      .http()
      .post('/api/auth/resend-verification')
      .send({ email: user!.email })
      .expect(204);
    expect(await deliveries.countDocuments()).toBe(0);
  });

  it('rolls back registration when queuing fails', async () => {
    vi.spyOn(
      t.moduleRef.get(EmailDeliveryService),
      'enqueueVerification',
    ).mockRejectedValueOnce(new Error('queue unavailable'));
    await t.http().post('/api/auth/register').send(registration).expect(500);
    expect(await users.countDocuments()).toBe(0);
    expect(await deliveries.countDocuments()).toBe(0);
  });

  it('rolls back a resend when queuing fails, preserving the original link', async () => {
    const original = await registerAndDeliver();
    vi.spyOn(
      t.moduleRef.get(EmailDeliveryService),
      'enqueueVerification',
    ).mockRejectedValueOnce(new Error('queue unavailable'));
    await t
      .http()
      .post('/api/auth/resend-verification')
      .send({ email: registration.email })
      .expect(500);
    await t.http().get(`${original.pathname}${original.search}`).expect(204);
  });

  it.each([undefined, '', 'not-a-token', ['one', 'two']])(
    'rejects malformed token %j',
    async (token) => {
      const result = await t
        .http()
        .get('/api/auth/verify-email')
        .query({ token })
        .expect(400);
      expect(result.body.code).toBe('VALIDATION_FAILED');
    },
  );

  it('validates resend input and documents both routes in Swagger', async () => {
    const result = await t
      .http()
      .post('/api/auth/resend-verification')
      .send({ email: 'bad', userId: 'untrusted' })
      .expect(400);
    expect(result.body.code).toBe('VALIDATION_FAILED');
    const document = SwaggerModule.createDocument(
      t.app,
      new DocumentBuilder().build(),
    );
    expect(document.paths['/api/auth/verify-email']?.get?.summary).toContain(
      'ACC-02',
    );
    expect(
      document.paths['/api/auth/resend-verification']?.post?.responses['204'],
    ).toBeDefined();
  });

  it('does not resolve a link for deactivated accounts', async () => {
    const link = await registerAndDeliver();
    await users.updateOne({}, { $set: { status: 'deactivated' } });
    const [userId, requestId] = link.searchParams.get('token')!.split('.');
    await expect(
      t.moduleRef
        .get(EmailRecipientRegistry)
        .getVerificationLink(userId, requestId),
    ).resolves.toBeNull();
    const result = await t
      .http()
      .get(`${link.pathname}${link.search}`)
      .expect(400);
    expect(result.body.code).toBe('INVALID_VERIFICATION_LINK');
  });
});
