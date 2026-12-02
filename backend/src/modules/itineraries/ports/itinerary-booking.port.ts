import type { BookingType } from '../../../common/database/booking-type.js';

/** The owner's persisted booking price, never a provider's current quote (ITN-27). */
export interface ItineraryBooking {
  status:
    'pending_payment' | 'confirmed' | 'completed' | 'expired' | 'cancelled';
  amountMinor: number;
  currency: string;
}

/** Owned by itineraries; booking modules register their adapters (ITN-27). */
export interface ItineraryBookingSource {
  readonly bookingType: BookingType;
  /** Returns any status; throws 404 NOT_FOUND for a missing or non-owned booking. IDs are strings. */
  getBooking(bookingId: string, userId: string): Promise<ItineraryBooking>;
}
