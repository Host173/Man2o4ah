import { ErrorCode } from '../../src/common/errors/error-codes.js';
import type { SeatableBooking } from '../../src/modules/flights/ports/seatable-booking.port.js';
import { FakeSeatableBooking } from './seatable-booking.fake.js';

describe('FakeSeatableBooking', () => {
  const booking: SeatableBooking = {
    id: 'b-1',
    status: 'pending_payment',
    holdExpiresAt: new Date('2027-01-01T12:10:00.000Z'),
    segments: [{ flightId: 'f-1', cabinId: 'c-1' }],
    passengers: [{ id: 'p-1', type: 'adult' }],
  };

  it('gives the owner a copy of the stored booking', async () => {
    const fake = new FakeSeatableBooking();
    fake.set('u-1', booking);
    const result = await fake.getSeatable('b-1', 'u-1');
    expect(result).toEqual(booking);
    result.status = 'cancelled';
    result.holdExpiresAt.setTime(0);
    expect((await fake.getSeatable('b-1', 'u-1')).status).toBe(
      'pending_payment',
    );
    expect((await fake.getSeatable('b-1', 'u-1')).holdExpiresAt).toEqual(
      booking.holdExpiresAt,
    );
  });

  it('answers 404 NOT_FOUND to another user and for an unknown booking', async () => {
    const fake = new FakeSeatableBooking();
    fake.set('u-1', booking);
    for (const [bookingId, userId] of [
      ['b-1', 'u-2'],
      ['b-2', 'u-1'],
    ]) {
      await expect(fake.getSeatable(bookingId, userId)).rejects.toMatchObject({
        response: { code: ErrorCode.NotFound },
      });
    }
  });

  it('changes a status with setStatus and forgets everything with clear', async () => {
    const fake = new FakeSeatableBooking();
    fake.set('u-1', booking);
    fake.setStatus('b-1', 'expired');
    expect((await fake.getSeatable('b-1', 'u-1')).status).toBe('expired');
    expect(() => fake.setStatus('b-9', 'expired')).toThrow(/b-9/);
    fake.clear();
    await expect(fake.getSeatable('b-1', 'u-1')).rejects.toMatchObject({
      response: { code: ErrorCode.NotFound },
    });
  });
});
