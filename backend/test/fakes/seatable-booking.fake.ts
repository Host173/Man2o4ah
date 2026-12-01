import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../src/common/errors/error-codes.js';
import type {
  SeatableBooking,
  SeatableBookingSource,
  SeatableBookingStatus,
} from '../../src/modules/flights/ports/seatable-booking.port.js';
import type { PublicApi } from './public-api.js';

/**
 * A working `SeatableBookingSource` (FLT-28): `set(userId, booking)`, then
 * `getSeatable` returns a copy to its owner and throws 404 NOT_FOUND to
 * anyone else. `setStatus` changes a stored booking's status.
 */
export class FakeSeatableBooking implements PublicApi<SeatableBookingSource> {
  private readonly entries = new Map<
    string,
    { userId: string; booking: SeatableBooking }
  >();

  set(userId: string, booking: SeatableBooking): void {
    this.entries.set(booking.id, { userId, booking: structuredClone(booking) });
  }

  setStatus(bookingId: string, status: SeatableBookingStatus): void {
    const entry = this.entries.get(bookingId);
    if (!entry) throw new Error(`No fake booking ${bookingId}.`);
    entry.booking.status = status;
  }

  clear(): void {
    this.entries.clear();
  }

  // Async so a 404 rejects the promise, like the real implementer.
  async getSeatable(
    bookingId: string,
    userId: string,
  ): Promise<SeatableBooking> {
    const entry = this.entries.get(bookingId);
    if (!entry || entry.userId !== userId) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Booking not found',
      });
    }
    return structuredClone(entry.booking);
  }
}
