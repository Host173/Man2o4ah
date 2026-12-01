import { Injectable } from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { BookingType } from '../../common/database/booking-type.js';
import type {
  ItineraryBooking,
  ItineraryBookingSource,
} from '../itineraries/ports/itinerary-booking.port.js';
import { ItineraryBookingRegistry } from '../itineraries/ports/itinerary-booking.registry.js';
import { FlightPayableBooking } from './flight-payable-booking.js';

@Injectable()
export class FlightItineraryBooking
  implements ItineraryBookingSource, OnModuleInit
{
  readonly bookingType = BookingType.FLIGHT;

  constructor(
    private readonly registry: ItineraryBookingRegistry,
    private readonly bookings: FlightPayableBooking,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  /** ITN-27: reuses this module's owner-scoped persisted price reader. */
  async getBooking(
    bookingId: string,
    userId: string,
  ): Promise<ItineraryBooking> {
    const { status, amountMinor, currency } = await this.bookings.getPayable(
      bookingId,
      userId,
    );
    return { status, amountMinor, currency };
  }
}
