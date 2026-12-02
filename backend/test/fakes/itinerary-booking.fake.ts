import { NotFoundException } from '@nestjs/common';
import type { BookingType } from '../../src/common/database/booking-type.js';
import { ErrorCode } from '../../src/common/errors/error-codes.js';
import type {
  ItineraryBooking,
  ItineraryBookingSource,
} from '../../src/modules/itineraries/ports/itinerary-booking.port.js';
import type { PublicApi } from './public-api.js';

export interface FakeItineraryBooking extends ItineraryBooking {
  userId: string;
}

/** ITN-27: mutable booking fixtures with owner-scoped, independent price views. */
export class FakeItineraryBookingSource implements PublicApi<ItineraryBookingSource> {
  constructor(
    readonly bookingType: BookingType,
    readonly entries = new Map<string, FakeItineraryBooking>(),
  ) {}

  async getBooking(
    bookingId: string,
    userId: string,
  ): Promise<ItineraryBooking> {
    const booking = this.entries.get(bookingId);
    if (!booking || booking.userId !== userId) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Booking not found',
      });
    }
    return {
      status: booking.status,
      amountMinor: booking.amountMinor,
      currency: booking.currency,
    };
  }
}
