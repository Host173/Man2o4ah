import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBrowserApp } from './browser-app.js';
import type { FullApp } from '../support/full-app.js';
import { JOURNEY_TIMEOUT } from '../support/full-app.js';
import { createTestApp } from '../support/test-app.js';

describe(
  'browser-only backend harness (FE-82)',
  { timeout: JOURNEY_TIMEOUT },
  () => {
    let world: FullApp;
    beforeAll(async () => {
      world = await createBrowserApp();
    }, JOURNEY_TIMEOUT);
    afterAll(async () => {
      await world?.t.close();
    }, JOURNEY_TIMEOUT);

    it('only declares readiness after the in-memory demo seed completes', async () => {
      const response = await world.t
        .http()
        .get('/api/__test/ready')
        .expect(200);
      expect(response.body).toEqual({ ready: true });
      expect(world.t.connection.host).toBe('127.0.0.1');
    });

    it('rejects real payment identifiers and invalid outcomes', async () => {
      await world.t
        .http()
        .post('/api/__test/payments/pi_live/succeeded')
        .expect(400);
      await world.t
        .http()
        .post('/api/__test/payments/pi_fake_1/unknown')
        .expect(400);
    });

    it('does not register browser-only controls in ordinary app wiring', async () => {
      const ordinary = await createTestApp();
      try {
        await ordinary.http().get('/api/__test/ready').expect(404);
      } finally {
        await ordinary.close();
      }
    });
  },
);
