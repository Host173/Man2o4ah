// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  canDecrement,
  canIncrement,
  travelersCountLabel,
  travelersLabel,
  type TravelerCounts,
} from './travelers';

const c = (adults: number, children = 0, infants = 0): TravelerCounts => ({
  adults,
  children,
  infants,
});

describe('traveller rules', () => {
  it('stops at 9 travellers, infants included (DECISIONS: 9 passengers per booking)', () => {
    expect(canIncrement('adults', c(8, 0))).toBe(true);
    expect(canIncrement('adults', c(5, 4))).toBe(false);
    expect(canIncrement('children', c(5, 4))).toBe(false);
    expect(canIncrement('children', c(1, 7))).toBe(true);
    // Eight in total: a ninth, infant, is allowed; a tenth is not.
    expect(canIncrement('infants', c(5, 0, 3))).toBe(true);
    expect(canIncrement('infants', c(5, 0, 4))).toBe(false);
    expect(canIncrement('adults', c(5, 0, 4))).toBe(false);
    expect(canIncrement('children', c(4, 1, 4))).toBe(false);
  });

  it('allows at most one infant per adult', () => {
    expect(canIncrement('infants', c(2, 0, 1))).toBe(true);
    expect(canIncrement('infants', c(2, 0, 2))).toBe(false);
  });

  it('keeps at least one adult and never fewer adults than infants', () => {
    expect(canDecrement('adults', c(1))).toBe(false);
    expect(canDecrement('adults', c(2))).toBe(true);
    expect(canDecrement('adults', c(2, 0, 2))).toBe(false);
    expect(canDecrement('adults', c(3, 0, 2))).toBe(true);
  });

  it('never goes below zero children or infants', () => {
    expect(canDecrement('children', c(1, 0))).toBe(false);
    expect(canDecrement('children', c(1, 1))).toBe(true);
    expect(canDecrement('infants', c(1, 0, 0))).toBe(false);
    expect(canDecrement('infants', c(1, 0, 1))).toBe(true);
  });

  it('labels counts in singular and plural, leaving out zeros except adults', () => {
    expect(travelersLabel(c(1))).toBe('1 adult');
    expect(travelersLabel(c(2, 1, 1))).toBe('2 adults, 1 child, 1 infant');
    expect(travelersLabel(c(3, 2, 2))).toBe('3 adults, 2 children, 2 infants');
    expect(travelersLabel(c(2, 0, 1))).toBe('2 adults, 1 infant');
    expect(travelersLabel(c(0, 2))).toBe('0 adults, 2 children');
    expect(travelersCountLabel(c(1))).toBe('1 traveller');
    expect(travelersCountLabel(c(2, 1))).toBe('3 travellers');
  });
});
