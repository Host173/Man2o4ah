import { CabinClass } from '../../common/database/cabin-class.js';
import {
  MAX_SELECTABLE_SEATS,
  hasSeatMap,
  isSeatOfCabin,
  seatIndex,
  seatNumbers,
} from './seat-map.js';

describe('seat map (FLT-28)', () => {
  it('numbers seats row by row with six letters in economy', () => {
    expect(seatNumbers(CabinClass.ECONOMY, 8)).toEqual([
      '1A',
      '1B',
      '1C',
      '1D',
      '1E',
      '1F',
      '2A',
      '2B',
    ]);
  });

  it.each([
    [CabinClass.FIRST, ['1A', '1B', '1C', '1D', '2A']],
    [CabinClass.BUSINESS, ['1A', '1B', '1C', '1D', '2A']],
    [CabinClass.PREMIUM_ECONOMY, ['1A', '1B', '1C', '1D', '1E']],
  ])('uses the row width of %s', (cabinClass, expected) => {
    expect(seatNumbers(cabinClass, 5)).toEqual(expected);
  });

  it('offers a seat map from 1 up to MAX_SELECTABLE_SEATS seats only', () => {
    expect(hasSeatMap(0)).toBe(false);
    expect(hasSeatMap(1)).toBe(true);
    expect(hasSeatMap(MAX_SELECTABLE_SEATS)).toBe(true);
    expect(hasSeatMap(MAX_SELECTABLE_SEATS + 1)).toBe(false);
    expect(seatNumbers(CabinClass.ECONOMY, MAX_SELECTABLE_SEATS)).toHaveLength(
      MAX_SELECTABLE_SEATS,
    );
    expect(seatNumbers(CabinClass.ECONOMY, MAX_SELECTABLE_SEATS + 1)).toEqual(
      [],
    );
  });

  it('accepts the first and the last seat and refuses the one after', () => {
    expect(isSeatOfCabin('1A', CabinClass.ECONOMY, 8)).toBe(true);
    expect(isSeatOfCabin('2B', CabinClass.ECONOMY, 8)).toBe(true);
    expect(isSeatOfCabin('2C', CabinClass.ECONOMY, 8)).toBe(false);
  });

  it.each(['0A', '1G', '1a', 'A1', '', '01A', '12345A', '1 A'])(
    'refuses the malformed or unknown seat %j',
    (seatNumber) => {
      expect(isSeatOfCabin(seatNumber, CabinClass.ECONOMY, 600)).toBe(false);
    },
  );

  it('refuses a letter past the row width of the cabin class', () => {
    expect(isSeatOfCabin('1E', CabinClass.BUSINESS, 40)).toBe(false);
    expect(isSeatOfCabin('1D', CabinClass.BUSINESS, 40)).toBe(true);
  });

  it('refuses every seat of a cabin without a seat map', () => {
    expect(
      isSeatOfCabin('1A', CabinClass.ECONOMY, MAX_SELECTABLE_SEATS + 1),
    ).toBe(false);
  });

  it('gives the 0-based position of a seat, or null for a malformed one', () => {
    expect(seatIndex('1A', CabinClass.ECONOMY)).toBe(0);
    expect(seatIndex('2B', CabinClass.ECONOMY)).toBe(7);
    expect(seatIndex('2A', CabinClass.BUSINESS)).toBe(4);
    expect(seatIndex('1E', CabinClass.BUSINESS)).toBeNull();
    expect(seatIndex('0A', CabinClass.ECONOMY)).toBeNull();
  });
});
