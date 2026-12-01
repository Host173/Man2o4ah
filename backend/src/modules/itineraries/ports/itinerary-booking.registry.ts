import { Injectable } from '@nestjs/common';
import type { BookingType } from '../../../common/database/booking-type.js';
import type { ItineraryBookingSource } from './itinerary-booking.port.js';

/** Implementers register in onModuleInit; itineraries never imports booking modules (ITN-27). */
@Injectable()
export class ItineraryBookingRegistry {
  private readonly sources = new Map<BookingType, ItineraryBookingSource>();

  register(source: ItineraryBookingSource): void {
    if (this.sources.has(source.bookingType)) {
      throw new Error(
        `An itinerary booking source is already registered for ${source.bookingType}.`,
      );
    }
    this.sources.set(source.bookingType, source);
  }

  get(bookingType: BookingType): ItineraryBookingSource {
    const source = this.sources.get(bookingType);
    if (!source) {
      throw new Error(
        `No itinerary booking source is registered for ${bookingType}.`,
      );
    }
    return source;
  }
}
