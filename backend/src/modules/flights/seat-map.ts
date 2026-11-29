import { CabinClass } from '../../common/database/cabin-class.js';

/*
 * The seat map of a cabin (FLT-28). It is derived from the cabin's class and
 * `totalSeats`, never stored: seats are numbered row by row from `1A`, and
 * the last row may be partly filled. Numbers start again at row 1 in every
 * cabin, so a seat is identified by its cabin and its number together.
 */

/** Seat letters of one row, by cabin class. */
export const SEAT_LETTERS: Record<CabinClass, readonly string[]> = {
  [CabinClass.FIRST]: ['A', 'B', 'C', 'D'],
  [CabinClass.BUSINESS]: ['A', 'B', 'C', 'D'],
  [CabinClass.PREMIUM_ECONOMY]: ['A', 'B', 'C', 'D', 'E', 'F'],
  [CabinClass.ECONOMY]: ['A', 'B', 'C', 'D', 'E', 'F'],
};

/**
 * Larger cabins have no seat map, so a cabin of millions of seats can never
 * make one request build millions of entries. The largest airliners seat
 * fewer than 1000 passengers.
 */
export const MAX_SELECTABLE_SEATS = 1000;

const SEAT_NUMBER = /^([1-9]\d{0,3})([A-Z])$/;

/** Whether a cabin of this size offers seat selection. */
export function hasSeatMap(totalSeats: number): boolean {
  return totalSeats >= 1 && totalSeats <= MAX_SELECTABLE_SEATS;
}

/** Every seat number of the cabin, in order: `1A, 1B, …`. Empty without a seat map. */
export function seatNumbers(
  cabinClass: CabinClass,
  totalSeats: number,
): string[] {
  if (!hasSeatMap(totalSeats)) return [];
  const letters = SEAT_LETTERS[cabinClass];
  return Array.from({ length: totalSeats }, (_, index) => {
    const row = Math.floor(index / letters.length) + 1;
    return `${row}${letters[index % letters.length]}`;
  });
}

/** Whether `seatNumber` (e.g. `12C`) is a seat of this cabin. */
export function isSeatOfCabin(
  seatNumber: string,
  cabinClass: CabinClass,
  totalSeats: number,
): boolean {
  if (!hasSeatMap(totalSeats)) return false;
  const match = SEAT_NUMBER.exec(seatNumber);
  if (!match) return false;
  const letters = SEAT_LETTERS[cabinClass];
  const letterIndex = letters.indexOf(match[2]);
  if (letterIndex === -1) return false;
  const index = (Number(match[1]) - 1) * letters.length + letterIndex;
  return index < totalSeats;
}
