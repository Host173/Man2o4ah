import { Injectable } from '@nestjs/common';
import type { SeatableBookingSource } from './seatable-booking.port.js';

/** Flights owns this registry; flight-bookings registers its source in onModuleInit (FLT-28). */
@Injectable()
export class SeatableBookingRegistry {
  private source?: SeatableBookingSource;

  /** Registers the one implementer; a second one is a wiring bug. */
  register(source: SeatableBookingSource): void {
    if (this.source) {
      throw new Error('A SeatableBookingSource is already registered.');
    }
    this.source = source;
  }

  /** The implementer; none registered is a wiring bug (500). */
  get(): SeatableBookingSource {
    if (!this.source) {
      throw new Error('No SeatableBookingSource is registered.');
    }
    return this.source;
  }
}
