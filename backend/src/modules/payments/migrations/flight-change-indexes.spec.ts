import { Types } from 'mongoose';
import { clearCollections } from '../../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../../test/support/mongo-memory.js';
import {
  createTestApp,
  type TestApp,
} from '../../../../test/support/test-app.js';
import { upgradeFlightChangeIndexes } from './flight-change-indexes.js';

describe('FLT-27 payment/refund index upgrade', () => {
  let t: TestApp;
  const replacement = { bookingType: 1, bookingId: 1, changeId: 1 } as const;
  const legacy = { bookingType: 1, bookingId: 1 } as const;

  beforeAll(async () => {
    t = await createTestApp();
  }, HOOK_TIMEOUT);
  afterAll(() => t.close(), HOOK_TIMEOUT);
  beforeEach(async () => {
    await clearCollections(t.connection);
    for (const name of ['payments', 'refunds']) {
      const collection = t.connection.collection(name);
      await collection.createIndex(legacy, {
        unique: true,
        name: `legacy_${name}`,
      });
      await collection.createIndex({ userId: 1 });
    }
  });
  afterEach(async () => {
    for (const name of ['payments', 'refunds']) {
      await t.connection.collection(name).drop();
    }
  });

  it('replaces only the legacy indexes, preserves documents and is safe to rerun', async () => {
    const bookingId = new Types.ObjectId();
    const changeId = new Types.ObjectId();
    const original = { bookingType: 'flight', bookingId };
    for (const name of ['payments', 'refunds']) {
      const collection = t.connection.collection(name);
      await collection.insertOne({ ...original });
      await expect(
        collection.insertOne({ ...original, changeId }),
      ).rejects.toMatchObject({ code: 11000 });
    }

    await upgradeFlightChangeIndexes(t.connection);
    await upgradeFlightChangeIndexes(t.connection);

    for (const name of ['payments', 'refunds']) {
      const collection = t.connection.collection(name);
      await collection.insertOne({ ...original, changeId });
      expect(await collection.countDocuments()).toBe(2);
      for (const doc of [original, { ...original, changeId }]) {
        await expect(collection.insertOne({ ...doc })).rejects.toMatchObject({
          code: 11000,
        });
      }
      const indexes = await collection.indexes();
      expect(indexes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ key: replacement, unique: true }),
          expect.objectContaining({ key: { userId: 1 } }),
        ]),
      );
      expect(indexes.some((i) => i.name === `legacy_${name}`)).toBe(false);
    }
  });

  it('keeps both legacy constraints when a replacement index cannot be built', async () => {
    await t.connection.collection('refunds').createIndex(replacement, {
      name: 'bookingType_1_bookingId_1_changeId_1',
      unique: false,
    });

    await expect(upgradeFlightChangeIndexes(t.connection)).rejects.toThrow();

    for (const name of ['payments', 'refunds']) {
      expect(await t.connection.collection(name).indexes()).toContainEqual(
        expect.objectContaining({ key: legacy, unique: true }),
      );
    }
  });
});
