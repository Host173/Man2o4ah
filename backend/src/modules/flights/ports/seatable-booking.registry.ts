import { Injectable } from '@nestjs/common';
import type { SeatableBookingSource } from './seatable-booking.port.js';

/**
 * Where flight-bookings plugs in as the `SeatableBookingSource` (FLT-28).
 * flight-bookings imports `FlightsModule`, so flights must never import it:
 * the implementer registers itself in `onModuleInit`.
 *
 * ```ts
 * @Injectable()
 * export class FlightSeatableBooking implements SeatableBookingSource, OnModuleInit {
 *   constructor(private readonly registry: SeatableBookingRegistry) {}
 *   onModuleInit() { this.registry.register(this); }
 *   // getSeatable …
 * }
 * ```
 */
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
