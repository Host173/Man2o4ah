import { getModelToken } from '@nestjs/mongoose';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { FakeReferenceDataService } from '../../../test/fakes/reference-data.fake.js';
import { FakeSeatableBooking } from '../../../test/fakes/seatable-booking.fake.js';
import { loginAs } from '../../../test/support/auth.js';
import type { LoggedInUser } from '../../../test/support/auth.js';
import { clearCollections } from '../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../test/support/mongo-memory.js';
import { createTestApp, type TestApp } from '../../../test/support/test-app.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UserRole } from '../accounts/schemas/user.schema.js';
import { ReferenceDataService } from '../reference-data/reference-data.service.js';
import { FlightBookingsModule } from '../flight-bookings/flight-bookings.module.js';
import { FlightSeatableBooking } from '../flight-bookings/flight-seatable-booking.js';
import type { SeatableBooking } from './ports/seatable-booking.port.js';
import { SeatableBookingRegistry } from './ports/seatable-booking.registry.js';
import { Airline } from './schemas/airline.schema.js';
import { Flight } from './schemas/flight.schema.js';

describe('Seat selection HTTP API (FLT-28)', () => {
  let t: TestApp;
  let flights: Model<Flight>;
  let airlines: Model<Airline>;
  const bookings = new FakeSeatableBooking();

  beforeAll(async () => {
    t = await createTestApp({
      imports: [FlightBookingsModule],
      override: (builder) =>
        builder
          .overrideProvider(FlightSeatableBooking)
          .useValue(bookings)
          .overrideProvider(ReferenceDataService)
          .useValue(new FakeReferenceDataService()),
    });
    t.moduleRef.get(SeatableBookingRegistry).register(bookings);
    flights = t.moduleRef.get<Model<Flight>>(getModelToken(Flight.name));
    airlines = t.moduleRef.get<Model<Airline>>(getModelToken(Airline.name));
  }, HOOK_TIMEOUT);
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-19T12:00:00.000Z'));
    await clearCollections(t.connection);
    bookings.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  afterAll(() => t.close(), HOOK_TIMEOUT);

  async function createFlight() {
    const airline = await airlines.create({
      name: 'EgyptAir',
      code: 'MS',
      isActive: true,
    });
    const cabinId = new Types.ObjectId();
    const flight = await flights.create({
      airlineId: airline._id,
      flightNumber: 'MS 100',
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureAt: new Date('2027-03-14T10:00:00.000Z'),
      arrivalAt: new Date('2027-03-14T14:00:00.000Z'),
      departureLocalDate: '2027-03-14',
      durationMinutes: 240,
      status: 'scheduled',
      hasBookings: true,
      cabins: [
        {
          _id: cabinId,
          cabinClass: 'economy',
          totalSeats: 6,
          availableSeats: 4,
          heldSeats: 2,
          bookedSeats: 0,
          priceMinor: 25000,
          freeBags: 1,
          maxBagWeightKg: 23,
        },
      ],
    });
    return { id: flight._id.toHexString(), cabinId: cabinId.toHexString() };
  }

  function bookingOf(
    user: LoggedInUser,
    flight: { id: string; cabinId: string },
    status: SeatableBooking['status'] = 'pending_payment',
  ): SeatableBooking {
    const value: SeatableBooking = {
      id: new Types.ObjectId().toHexString(),
      status,
      holdExpiresAt: new Date(Date.now() + 600_000),
      segments: [{ flightId: flight.id, cabinId: flight.cabinId }],
      passengers: [
        { id: new Types.ObjectId().toHexString(), type: 'adult' },
        { id: new Types.ObjectId().toHexString(), type: 'adult' },
      ],
    };
    bookings.set(user.id, value);
    return value;
  }

  function patchSeat(
    user: LoggedInUser | undefined,
    value: SeatableBooking,
    body: Record<string, unknown>,
  ) {
    const request = t.http().patch(`/api/flight-bookings/${value.id}/seat`);
    if (user) request.set('Cookie', user.cookie);
    return request.send({
      flightId: value.segments[0].flightId,
      passengerId: value.passengers[0].id,
      ...body,
    });
  }

  it('shows the seat map to a guest', async () => {
    const flight = await createFlight();
    const response = await t
      .http()
      .get(`/api/flights/${flight.id}/seats`)
      .expect(200);
    expect(response.body).toEqual({
      _id: flight.id,
      cabins: [
        {
          cabinId: flight.cabinId,
          cabinClass: 'economy',
          seatsPerRow: 6,
          seatSelection: true,
          seats: ['1A', '1B', '1C', '1D', '1E', '1F'].map((seatNumber) => ({
            seatNumber,
            available: true,
          })),
        },
      ],
    });
  });

  it('answers 400 for a malformed flight ID and 404 for an unknown one', async () => {
    const bad = await t.http().get('/api/flights/nope/seats').expect(400);
    expect(bad.body.code).toBe(ErrorCode.ValidationFailed);
    const missing = await t
      .http()
      .get(`/api/flights/${new Types.ObjectId().toHexString()}/seats`)
      .expect(404);
    expect(missing.body.code).toBe(ErrorCode.NotFound);
  });

  it('chooses a seat for the owner and shows it on the booking and the map', async () => {
    const user = await loginAs(t.connection, UserRole.USER);
    const flight = await createFlight();
    const value = bookingOf(user, flight);

    const response = await patchSeat(user, value, { seatNumber: '1C' }).expect(
      200,
    );
    const expected = [
      {
        flightId: flight.id,
        cabinId: flight.cabinId,
        passengerId: value.passengers[0].id,
        seatNumber: '1C',
      },
    ];
    expect(response.body).toEqual(expected);
    expect(response.headers['cache-control']).toBe('private, no-store');

    const mine = await t
      .http()
      .get(`/api/flight-bookings/${value.id}/seats`)
      .set('Cookie', user.cookie)
      .expect(200);
    expect(mine.body).toEqual(expected);

    const map = await t.http().get(`/api/flights/${flight.id}/seats`);
    const seat = map.body.cabins[0].seats.find(
      (s: { seatNumber: string }) => s.seatNumber === '1C',
    );
    expect(seat.available).toBe(false);
  });

  it('releases a seat with seatNumber null', async () => {
    const user = await loginAs(t.connection, UserRole.USER);
    const value = bookingOf(user, await createFlight());
    await patchSeat(user, value, { seatNumber: '1A' }).expect(200);
    const response = await patchSeat(user, value, { seatNumber: null }).expect(
      200,
    );
    expect(response.body).toEqual([]);
  });

  it('answers 409 and removes the assignment when a seat write crosses departure', async () => {
    const flight = await createFlight();
    const stored = await flights.findById(flight.id).lean().orFail();
    vi.setSystemTime(new Date(stored.departureAt.getTime() - 1));
    const user = await loginAs(t.connection, UserRole.USER);
    const value = bookingOf(user, flight, 'confirmed');
    vi.spyOn(bookings, 'getSeatable')
      .mockResolvedValueOnce(structuredClone(value))
      .mockImplementationOnce(async () => {
        vi.setSystemTime(stored.departureAt);
        return value;
      });

    const response = await patchSeat(user, value, { seatNumber: '1A' }).expect(
      409,
    );
    expect(response.body.code).toBe(ErrorCode.InvalidStatusTransition);
    const seats = await t
      .http()
      .get(`/api/flight-bookings/${value.id}/seats`)
      .set('Cookie', user.cookie)
      .expect(200);
    expect(seats.body).toEqual([]);
  });

  it('answers 409 SEATS_UNAVAILABLE for a seat another user took', async () => {
    const flight = await createFlight();
    const first = await loginAs(t.connection, UserRole.USER);
    const second = await loginAs(t.connection, UserRole.USER);
    await patchSeat(first, bookingOf(first, flight), {
      seatNumber: '1A',
    }).expect(200);

    const response = await patchSeat(second, bookingOf(second, flight), {
      seatNumber: '1A',
    }).expect(409);
    expect(response.body.code).toBe(ErrorCode.SeatsUnavailable);
  });

  it('answers 409 INVALID_STATUS_TRANSITION on an expired booking', async () => {
    const user = await loginAs(t.connection, UserRole.USER);
    const value = bookingOf(user, await createFlight(), 'expired');
    const response = await patchSeat(user, value, { seatNumber: '1A' }).expect(
      409,
    );
    expect(response.body.code).toBe(ErrorCode.InvalidStatusTransition);
  });

  it('answers 401 without a login', async () => {
    const user = await loginAs(t.connection, UserRole.USER);
    const value = bookingOf(user, await createFlight());
    const patch = await patchSeat(undefined, value, {
      seatNumber: '1A',
    }).expect(401);
    expect(patch.body.code).toBe(ErrorCode.NotAuthenticated);
    await t.http().get(`/api/flight-bookings/${value.id}/seats`).expect(401);
  });

  it.each([UserRole.USER, UserRole.AIRLINE_MODERATOR, UserRole.ADMIN])(
    'answers 404 to a %s who does not own the booking',
    async (role) => {
      const owner = await loginAs(t.connection, UserRole.USER);
      const value = bookingOf(owner, await createFlight());
      const other = await loginAs(t.connection, role);
      const patch = await patchSeat(other, value, {
        seatNumber: '1A',
      }).expect(404);
      expect(patch.body.code).toBe(ErrorCode.NotFound);
      const read = await t
        .http()
        .get(`/api/flight-bookings/${value.id}/seats`)
        .set('Cookie', other.cookie)
        .expect(404);
      expect(read.body.code).toBe(ErrorCode.NotFound);
    },
  );

  it.each([
    ['a missing seatNumber', { seatNumber: undefined }, 'seatNumber'],
    ['a lowercase seatNumber', { seatNumber: '1a' }, 'seatNumber'],
    ['a numeric seatNumber', { seatNumber: 12 }, 'seatNumber'],
    ['a malformed flightId', { flightId: 'x', seatNumber: '1A' }, 'flightId'],
    [
      'a malformed passengerId',
      { passengerId: 42, seatNumber: '1A' },
      'passengerId',
    ],
    ['an unknown field', { seatNumber: '1A', price: 1 }, 'price'],
  ])('answers 400 VALIDATION_FAILED for %s', async (_name, body, field) => {
    const user = await loginAs(t.connection, UserRole.USER);
    const value = bookingOf(user, await createFlight());
    const response = await patchSeat(user, value, body).expect(400);
    expect(response.body.code).toBe(ErrorCode.ValidationFailed);
    expect(response.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })]),
    );
  });

  it('answers 400 for a seat that is not in the booked cabin', async () => {
    const user = await loginAs(t.connection, UserRole.USER);
    const value = bookingOf(user, await createFlight());
    const response = await patchSeat(user, value, {
      seatNumber: '2A',
    }).expect(400);
    expect(response.body.details).toEqual([
      expect.objectContaining({ field: 'seatNumber' }),
    ]);
  });

  it('answers 400 for a malformed booking ID', async () => {
    const user = await loginAs(t.connection, UserRole.USER);
    const response = await t
      .http()
      .patch('/api/flight-bookings/nope/seat')
      .set('Cookie', user.cookie)
      .send({
        flightId: new Types.ObjectId().toHexString(),
        passengerId: new Types.ObjectId().toHexString(),
        seatNumber: '1A',
      })
      .expect(400);
    expect(response.body.code).toBe(ErrorCode.ValidationFailed);
  });

  it('leaves FLT-11 search availability unchanged when seats are chosen', async () => {
    const user = await loginAs(t.connection, UserRole.USER);
    const flight = await createFlight();
    const search = () =>
      t
        .http()
        .get('/api/flights/search')
        .query({ from: 'CAI', to: 'DXB', date: '2027-03-14', adults: 4 })
        .expect(200);

    const before = await search();
    expect(before.body.items).toHaveLength(1);
    expect(before.body.items[0].flight._id).toBe(flight.id);

    const value = bookingOf(user, flight);
    await patchSeat(user, value, { seatNumber: '1A' }).expect(200);
    await patchSeat(user, value, {
      passengerId: value.passengers[1].id,
      seatNumber: '1B',
    }).expect(200);

    const after = await search();
    expect(after.body.items[0].matchingCabins[0]).toMatchObject({
      _id: flight.cabinId,
      availableSeats: 4,
      heldSeats: 2,
    });
    expect(after.body.items[0].matchingCabins).toEqual(
      before.body.items[0].matchingCabins,
    );
  });

  it('opens the seat map of a flight found by FLT-11 search', async () => {
    await createFlight();
    const found = await t
      .http()
      .get('/api/flights/search')
      .query({ from: 'CAI', to: 'DXB', date: '2027-03-14', adults: 1 })
      .expect(200);
    const [item] = found.body.items;
    const map = await t
      .http()
      .get(`/api/flights/${item.flight._id}/seats`)
      .expect(200);
    expect(map.body.cabins.map((c: { cabinId: string }) => c.cabinId)).toEqual(
      item.matchingCabins.map((c: { _id: string }) => c._id),
    );
  });

  it('documents the three routes with FLT-28 summaries', () => {
    const document = SwaggerModule.createDocument(
      t.app,
      new DocumentBuilder().setTitle('Man2o4ah API').build(),
    );
    const operations = [
      document.paths['/api/flights/{id}/seats']?.get,
      document.paths['/api/flight-bookings/{id}/seats']?.get,
      document.paths['/api/flight-bookings/{id}/seat']?.patch,
    ];
    for (const operation of operations) {
      expect(operation?.summary).toMatch(/^FLT-28 /);
      expect(operation?.tags).toEqual(['flights']);
    }
  });
});
