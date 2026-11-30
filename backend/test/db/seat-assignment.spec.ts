import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import {
  SeatAssignment,
  SeatAssignmentSchema,
} from '../../src/modules/flights/schemas/seat-assignment.schema.js';
import {
  HOOK_TIMEOUT,
  startTestDatabase,
  type TestDatabase,
} from '../support/mongo-memory.js';

describe('seat-assignment unique indexes (FLT-28)', () => {
  let db: TestDatabase;
  let assignments: Model<SeatAssignment>;
  beforeAll(async () => {
    db = await startTestDatabase('seat-assignments');
    assignments = db.connection.model(
      SeatAssignment.name,
      SeatAssignmentSchema,
    );
    await assignments.init();
  }, HOOK_TIMEOUT);
  beforeEach(() => assignments.deleteMany({}));
  afterAll(() => db.stop(), HOOK_TIMEOUT);

  it('allows exactly one passenger per seat under concurrent writes', async () => {
    const flightId = new Types.ObjectId();
    const cabinId = new Types.ObjectId();
    const results = await Promise.allSettled(
      Array.from({ length: 6 }, () =>
        assignments.create({
          flightId,
          cabinId,
          seatNumber: '1A',
          bookingId: new Types.ObjectId(),
          passengerId: new Types.ObjectId(),
          userId: new Types.ObjectId(),
        }),
      ),
    );
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(rejected).toHaveLength(5);
    for (const result of rejected)
      expect(result.reason).toMatchObject({ code: 11000 });
    expect(await assignments.countDocuments()).toBe(1);
  });

  it('allows one seat per passenger per flight without conflating cabins or flights', async () => {
    const seat = {
      flightId: new Types.ObjectId(),
      cabinId: new Types.ObjectId(),
      bookingId: new Types.ObjectId(),
      passengerId: new Types.ObjectId(),
      userId: new Types.ObjectId(),
      seatNumber: '1A',
    };
    await assignments.create(seat);
    await expect(
      assignments.create({ ...seat, seatNumber: '1B' }),
    ).rejects.toMatchObject({ code: 11000 });
    await assignments.create({
      ...seat,
      cabinId: new Types.ObjectId(),
      passengerId: new Types.ObjectId(),
    });
    await assignments.create({ ...seat, flightId: new Types.ObjectId() });
    expect(await assignments.countDocuments()).toBe(3);
  });
});
