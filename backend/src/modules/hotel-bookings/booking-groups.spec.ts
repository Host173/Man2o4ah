import { groupQuery } from './booking-groups.js';
import { HotelReservationGroup } from './hotel-bookings.types.js';

const NOW = new Date('2027-03-10T08:00:00Z');
const TODAY = new Date('2027-03-10T00:00:00Z');

describe('groupQuery (HTL-20, BE-02)', () => {
  it('lists the four groups the page shows, in tab order', () => {
    expect(Object.values(HotelReservationGroup)).toEqual([
      'upcoming',
      'pending',
      'past',
      'cancelled',
    ]);
  });

  it('upcoming: confirmed stays not checked out yet, soonest check-in first', () => {
    expect(groupQuery('upcoming', TODAY, NOW)).toEqual({
      filter: { status: 'confirmed', checkOutDate: { $gte: TODAY } },
      sort: { checkInDate: 1, _id: 1 },
    });
  });

  it('pending (BE-02): unpaid holds still running, soonest ending first', () => {
    // `$gt`: a hold ending exactly now is over, like the expiry job's `$lte` (HTL-16).
    expect(groupQuery('pending', TODAY, NOW)).toEqual({
      filter: { status: 'pending_payment', holdExpiresAt: { $gt: NOW } },
      sort: { holdExpiresAt: 1, _id: 1 },
    });
  });

  it('past: completed, or confirmed whose check-out has passed, most recent first', () => {
    expect(groupQuery('past', TODAY, NOW)).toEqual({
      filter: {
        $or: [
          { status: 'completed' },
          { status: 'confirmed', checkOutDate: { $lt: TODAY } },
        ],
      },
      sort: { checkInDate: -1, _id: -1 },
    });
  });

  it('cancelled: cancelled only, most recent check-in first', () => {
    expect(groupQuery('cancelled', TODAY, NOW)).toEqual({
      filter: { status: 'cancelled' },
      sort: { checkInDate: -1, _id: -1 },
    });
  });
});
