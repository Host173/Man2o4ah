/**
 * HTL-20: how "my hotel reservations" are grouped, matching flights (FLT-25, BE-02):
 * - upcoming: `confirmed` and check-out not passed (`checkOutDate >= today`)
 * - pending (BE-02): `pending_payment` whose hold has not ended (`holdExpiresAt > now`),
 *   soonest ending first, so the user can still pay
 * - past: `completed`, or `confirmed` whose check-out has passed
 * - cancelled: `cancelled`
 * `expired` reservations, and holds whose time is up before the expiry job runs, are in no group;
 * the owner can still open them with `GET /api/hotel-bookings/:id`.
 * The service adds the owner's `userId` to every filter.
 */
import type { QueryFilter, SortOrder } from 'mongoose';
import { HotelReservationGroup } from './hotel-bookings.types.js';
import { HotelReservationStatus } from './schemas/hotel-reservation.schema.js';
import type { HotelReservation } from './schemas/hotel-reservation.schema.js';

export interface GroupQuery {
  filter: QueryFilter<HotelReservation>;
  sort: Record<string, SortOrder>;
}

/**
 * The Mongo filter and sort for one group. `today` is the UTC calendar date (check-in and
 * check-out are date-only); `now` is the instant holds are compared with. `_id` breaks ties.
 */
export function groupQuery(
  group: HotelReservationGroup,
  today: Date,
  now: Date,
): GroupQuery {
  switch (group) {
    case HotelReservationGroup.UPCOMING:
      return {
        filter: {
          status: HotelReservationStatus.CONFIRMED,
          checkOutDate: { $gte: today },
        },
        sort: { checkInDate: 1, _id: 1 },
      };
    case HotelReservationGroup.PENDING:
      return {
        filter: {
          status: HotelReservationStatus.PENDING_PAYMENT,
          holdExpiresAt: { $gt: now },
        },
        sort: { holdExpiresAt: 1, _id: 1 },
      };
    case HotelReservationGroup.PAST:
      return {
        filter: {
          $or: [
            { status: HotelReservationStatus.COMPLETED },
            {
              status: HotelReservationStatus.CONFIRMED,
              checkOutDate: { $lt: today },
            },
          ],
        },
        sort: { checkInDate: -1, _id: -1 },
      };
    case HotelReservationGroup.CANCELLED:
      return {
        filter: { status: HotelReservationStatus.CANCELLED },
        sort: { checkInDate: -1, _id: -1 },
      };
  }
}
