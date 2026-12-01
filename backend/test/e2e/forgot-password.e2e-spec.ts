import { vi } from 'vitest';
import { ErrorCode } from '../../src/common/errors/error-codes.js';
import { SmtpMailer } from '../../src/modules/notifications/smtp-mailer.js';
import type { EmailMessage } from '../../src/modules/notifications/smtp-mailer.js';
import { clearCollections } from '../support/clear-collections.js';
import { JOURNEY_TIMEOUT } from '../support/full-app.js';
import { HOOK_TIMEOUT } from '../support/mongo-memory.js';
import { createTestApp } from '../support/test-app.js';
import type { TestApp } from '../support/test-app.js';

const OLD = 'travel2026';
const NEW = 'journey2027';
const LATEST = 'voyage2028';

function nextDelivery() {
  let resolve!: (message: EmailMessage) => void;
  const promise = new Promise<EmailMessage>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/**
 * ACC-07 end to end, only over HTTP: register, log in, forget the password,
 * follow the emailed link and log in again. The SMTP adapter is the only fake;
 * it captures the email the way a test inbox would.
 */
describe(
  'ACC-07: forgot password, from the email to the next login',
  { timeout: JOURNEY_TIMEOUT },
  () => {
    let t: TestApp;
    let delivery: ReturnType<typeof nextDelivery>;
    const send = vi.fn<(message: EmailMessage) => Promise<void>>();

    beforeAll(async () => {
      t = await createTestApp({
        override: (b) => b.overrideProvider(SmtpMailer).useValue({ send }),
      });
    }, HOOK_TIMEOUT);

    afterAll(() => t.close(), HOOK_TIMEOUT);

    beforeEach(async () => {
      await clearCollections(t.connection);
      send.mockReset();
      delivery = nextDelivery();
      send.mockImplementation(async (message) => {
        delivery.resolve(message);
      });
    });

    const register = (email: string) =>
      t
        .http()
        .post('/api/auth/register')
        .send({ name: 'Aisha', email, password: OLD, acceptTerms: true })
        .expect(201);

    const login = (email: string, password: string) =>
      t.http().post('/api/auth/login').send({ email, password });

    /** The cookies a request sends, taken from a raw login answer. */
    function cookieOf(res: { headers: Record<string, unknown> }): string {
      const lines = res.headers['set-cookie'] as string[];
      return lines.map((line) => line.split(';')[0]).join('; ');
    }

    /** Asks for a link and opens the last email, like the user would. */
    async function emailedLink(email: string): Promise<URL> {
      delivery = nextDelivery();
      await t
        .http()
        .post('/api/auth/forgot-password')
        .send({ email })
        .expect(204);
      const message = await delivery.promise;
      expect(message?.to).toBe(email);
      const link = message && /https?:\/\/\S+/.exec(message.text)?.[0];
      if (!link) throw new Error('No reset link was emailed');
      return new URL(link);
    }

    const reset = (token: string | null, newPassword: string) =>
      t.http().post('/api/auth/reset-password').send({ token, newPassword });

    const expectInvalidLink = (res: {
      status: number;
      body: Record<string, unknown>;
    }) => {
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        code: ErrorCode.ValidationFailed,
        details: [expect.objectContaining({ field: 'token' })],
      });
    };

    it('a replaced link fails, the newest link resets the password once, and every device is logged out', async () => {
      const email = 'aisha@example.com';
      await register(email);
      const phone = cookieOf(await login(email, OLD).expect(200));
      const laptop = cookieOf(await login(email, OLD).expect(200));

      // The user asks twice; only the second email's link may work.
      const first = await emailedLink(email);
      const second = await emailedLink(email);
      expect(second.origin + second.pathname).toBe(
        'http://localhost:3000/reset-password',
      );

      expectInvalidLink(await reset(first.searchParams.get('token'), NEW));

      await reset(second.searchParams.get('token'), NEW).expect(204);

      // Logged out everywhere: both earlier sessions are gone.
      await t.http().get('/api/auth/me').set('Cookie', phone).expect(401);
      await t.http().get('/api/auth/me').set('Cookie', laptop).expect(401);

      // The link works once.
      expectInvalidLink(await reset(second.searchParams.get('token'), LATEST));

      // Only the new password logs in.
      expect((await login(email, OLD)).status).toBe(401);
      const fresh = cookieOf(await login(email, NEW).expect(200));
      const me = await t.http().get('/api/auth/me').set('Cookie', fresh);
      expect(me.status).toBe(200);
      expect(me.body).toMatchObject({ email });
    });

    it('a locked-out user gets back in through a reset link', async () => {
      const email = 'locked@example.com';
      await register(email);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await login(email, 'wrong-password1');
      }
      const locked = await login(email, OLD);
      expect(locked.status).toBe(401);
      expect(locked.body).toMatchObject({ code: ErrorCode.AccountLocked });

      const link = await emailedLink(email);
      await reset(link.searchParams.get('token'), NEW).expect(204);

      await login(email, NEW).expect(200);
    });

    it('an unknown email gets the same answer and no email', async () => {
      await register('known@example.com');

      const known = await t
        .http()
        .post('/api/auth/forgot-password')
        .send({ email: 'known@example.com' });
      await delivery.promise;
      const unknown = await t
        .http()
        .post('/api/auth/forgot-password')
        .send({ email: 'unknown@example.com' });

      expect(unknown.status).toBe(204);
      expect(unknown.status).toBe(known.status);
      expect(unknown.text).toBe(known.text);
      expect(send).toHaveBeenCalledTimes(1);
    });
  },
);
