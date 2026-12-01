/** A flight booking's status, as seat selection sees it (mirrors the flight_bookings schema). */
export type SeatableBookingStatus =
  'pending_payment' | 'confirmed' | 'completed' | 'expired' | 'cancelled';

/** Seats can be chosen, changed or released only while the booking is in one of these statuses (FLT-28). */
export const SEATABLE_STATUSES: readonly SeatableBookingStatus[] = [
  'pending_payment',
  'confirmed',
];

/** One segment of the booking: the flight and the cabin its seats were held in. */
export interface SeatableSegment {
  flightId: string;
  cabinId: string;
}

/** One passenger of the booking. Infants take no seat (FLT-12b), so they cannot choose one. */
export interface SeatablePassenger {
  id: string;
  type: 'adult' | 'child' | 'infant';
}

/** What seat selection needs to know about a flight booking (FLT-28). */
export interface SeatableBooking {
  id: string;
  status: SeatableBookingStatus;
  /** Required even after confirmation; pending holds are eligible only while this is in the future. */
  holdExpiresAt: Date;
  segments: SeatableSegment[];
  passengers: SeatablePassenger[];
}

/**
 * Implemented by flight-bookings; owned by flights (FLT-28). flights may not
 * import flight-bookings (modules.md §4), so the booking module plugs itself
 * in through `SeatableBookingRegistry`.
 */
export interface SeatableBookingSource {
  /**
   * The user's booking with its segments and passengers, in any status.
   * Throws 404 NOT_FOUND if it doesn't exist or isn't the user's (ACC-11).
   */
  getSeatable(bookingId: string, userId: string): Promise<SeatableBooking>;
}
