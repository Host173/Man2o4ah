// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  buildFlightSearchUrl,
  FLIGHT_SEARCH_MESSAGES as M,
  parseFlightSearch,
  validateFlightSearch,
  type FlightSearch,
} from './flight-search';

const TODAY = '2027-01-10';

const roundTrip: FlightSearch = {
  from: 'CAI',
  to: 'DXB',
  depart: '2027-01-12',
  return: '2027-01-19',
  adults: 2,
  children: 1,
  infants: 0,
  cabin: 'business',
};

describe('buildFlightSearchUrl', () => {
  it('builds the exact URL contract, params in order', () => {
    expect(buildFlightSearchUrl(roundTrip)).toBe(
      '/flights?from=CAI&to=DXB&depart=2027-01-12&return=2027-01-19&adults=2&children=1&infants=0&cabin=business',
    );
  });

  it('omits return for one way and cabin when none was chosen', () => {
    const oneWay = { ...roundTrip, return: undefined, cabin: undefined };
    expect(buildFlightSearchUrl(oneWay)).toBe(
      '/flights?from=CAI&to=DXB&depart=2027-01-12&adults=2&children=1&infants=0',
    );
  });

  it('round-trips through parseFlightSearch', () => {
    const url = buildFlightSearchUrl(roundTrip);
    const params = new URLSearchParams(url.split('?')[1]);
    expect(parseFlightSearch(params)).toEqual(roundTrip);
    const record = Object.fromEntries(params.entries());
    expect(parseFlightSearch(record)).toEqual(roundTrip);
  });
});

describe('parseFlightSearch', () => {
  it('drops malformed values and defaults the counts', () => {
    expect(
      parseFlightSearch(
        new URLSearchParams(
          'from=Cairo&to=dxb&depart=2027-02-30&return=soon&adults=abc&children=-1&infants=1.5&cabin=gold',
        ),
      ),
    ).toEqual({ to: 'DXB', adults: 1, children: 0, infants: 0 });
  });

  it('defaults every count when nothing is given', () => {
    expect(parseFlightSearch({})).toEqual({
      adults: 1,
      children: 0,
      infants: 0,
    });
  });

  it('rejects zero adults and counts above the limit', () => {
    expect(parseFlightSearch({ adults: '0', children: '10' })).toMatchObject({
      adults: 1,
      children: 0,
    });
  });

  it('takes the first value of a repeated page param', () => {
    expect(parseFlightSearch({ from: ['LHR', 'CAI'] }).from).toBe('LHR');
  });
});

describe('validateFlightSearch', () => {
  const ok = { ...roundTrip };
  const cases: [string, Partial<FlightSearch>, Record<string, string>][] = [
    ['valid round trip', ok, {}],
    ['valid one way', { ...ok, return: undefined }, {}],
    ['departure today', { ...ok, depart: TODAY }, {}],
    ['return on the departure day', { ...ok, return: ok.depart }, {}],
    [
      'no departure airport',
      { ...ok, from: undefined },
      { from: M.fromMissing },
    ],
    ['no arrival airport', { ...ok, to: undefined }, { to: M.toMissing }],
    ['same airports', { ...ok, to: 'CAI' }, { to: M.sameAirport }],
    [
      'no departure date',
      { ...ok, depart: undefined },
      { depart: M.departMissing },
    ],
    [
      'departure in the past',
      { ...ok, depart: '2027-01-09', return: undefined },
      { depart: M.departPast },
    ],
    [
      'return before departure',
      { ...ok, return: '2027-01-11' },
      { return: M.returnBeforeDepart },
    ],
    ['no adult', { ...ok, adults: 0, infants: 0 }, { travelers: M.noAdult }],
    [
      'more infants than adults',
      { ...ok, adults: 1, infants: 2 },
      { travelers: M.infantsOverAdults },
    ],
    [
      'ten seated travellers',
      { ...ok, adults: 5, children: 5, infants: 0 },
      { travelers: M.tooMany },
    ],
    [
      'ten travellers with infants',
      { ...ok, adults: 5, children: 0, infants: 5 },
      { travelers: M.tooMany },
    ],
    [
      'nine travellers with infants',
      { ...ok, adults: 4, children: 1, infants: 4 },
      {},
    ],
  ];

  it.each(cases)('%s', (_name, search, expected) => {
    expect(validateFlightSearch(search, TODAY)).toEqual(expected);
  });

  it('asks for a return date on a round trip without one', () => {
    expect(
      validateFlightSearch({ ...ok, return: undefined }, TODAY, {
        roundTrip: true,
      }),
    ).toEqual({ return: M.returnMissing });
  });

  it('uses the plain messages from the ticket', () => {
    expect(M).toMatchObject({
      fromMissing: 'Choose a departure airport',
      sameAirport: 'Departure and arrival must be different airports',
      departPast: 'Choose a date from today on',
      returnBeforeDepart: "Return can't be before departure",
      noAdult: 'At least one adult is needed',
      infantsOverAdults: 'Each infant needs an adult',
      tooMany: 'At most 9 travellers, infants included',
    });
  });

  it('reports every invalid field at once', () => {
    expect(Object.keys(validateFlightSearch({}, TODAY))).toEqual([
      'from',
      'to',
      'depart',
    ]);
  });
});
