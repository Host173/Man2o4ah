import { BOOKING_GROUPS, groupQuery } from './booking-groups.js';

const NOW = new Date('2027-03-10T08:00:00Z');

describe('groupQuery (FLT-25)', () => {
  it('lists the four groups the page shows, in tab order', () => {
    expect(BOOKING_GROUPS).toEqual([
      'upcoming',
      'pending',
      'past',
      'cancelled',
    ]);
  });

  it('pending (BE-02): unpaid holds still running, soonest ending first', () => {
    // `$gt`: a hold ending exactly now is over, like the expiry job's `$lte` (FLT-22).
    expect(groupQuery('pending', NOW)).toEqual({
      filter: { status: 'pending_payment', holdExpiresAt: { $gt: NOW } },
      sort: { holdExpiresAt: 1, _id: 1 },
    });
  });

  it('upcoming: confirmed and not departed yet, soonest first', () => {
    expect(groupQuery('upcoming', NOW)).toEqual({
      filter: { status: 'confirmed', firstDepartureAt: { $gt: NOW } },
      sort: { firstDepartureAt: 1, _id: 1 },
    });
  });

  it('past: completed, or confirmed whose first flight has left, most recent first', () => {
    expect(groupQuery('past', NOW)).toEqual({
      filter: {
        $or: [
          { status: 'completed' },
          { status: 'confirmed', firstDepartureAt: { $lte: NOW } },
        ],
      },
      sort: { firstDepartureAt: -1, _id: -1 },
    });
  });

  it('cancelled: cancelled only, most recent departure first', () => {
    expect(groupQuery('cancelled', NOW)).toEqual({
      filter: { status: 'cancelled' },
      sort: { firstDepartureAt: -1, _id: -1 },
    });
  });
});
