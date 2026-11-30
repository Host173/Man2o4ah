import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { loginAs, type LoggedInUser } from '../../../test/support/auth.js';
import { clearCollections } from '../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../test/support/mongo-memory.js';
import { createTestApp, type TestApp } from '../../../test/support/test-app.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UserRole } from '../accounts/schemas/user.schema.js';
import { SeatableBookingRegistry } from '../flights/ports/seatable-booking.registry.js';
import { Flight } from '../flights/schemas/flight.schema.js';
import { SeatAssignment } from '../flights/schemas/seat-assignment.schema.js';
import { FlightBookingsModule } from './flight-bookings.module.js';
import { FlightBooking } from './schemas/flight-booking.schema.js';

const NOW = new Date('2027-01-01T12:00:00.000Z');
const DEADLINE = new Date(NOW.getTime() + 600_000);
const DEPARTURE = new Date('2027-02-01T12:00:00.000Z');

describe('production booking-seat wiring (FLT-28)', () => {
  let t: TestApp;
  let flights: Model<Flight>;
  let bookings: Model<FlightBooking>;
  let assignments: Model<SeatAssignment>;
  let owner: LoggedInUser;
  let flightId: Types.ObjectId;
  let cabinId: Types.ObjectId;

  beforeAll(async () => {
    t = await createTestApp({ imports: [FlightBookingsModule] });
    flights = t.moduleRef.get<Model<Flight>>(getModelToken(Flight.name));
    bookings = t.moduleRef.get<Model<FlightBooking>>(
      getModelToken(FlightBooking.name),
    );
    assignments = t.moduleRef.get<Model<SeatAssignment>>(
      getModelToken(SeatAssignment.name),
    );
  }, HOOK_TIMEOUT);

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    await clearCollections(t.connection);
    owner = await loginAs(t.connection, UserRole.USER);
    flightId = new Types.ObjectId();
    cabinId = new Types.ObjectId();
    await flights.create({
      _id: flightId,
      airlineId: new Types.ObjectId(),
      flightNumber: 'MS100',
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureAt: DEPARTURE,
      arrivalAt: new Date(DEPARTURE.getTime() + 3_600_000),
      departureLocalDate: '2027-02-01',
      durationMinutes: 60,
      status: 'scheduled',
      hasBookings: true,
      cabins: [
        {
          _id: cabinId,
          cabinClass: 'economy',
          totalSeats: 6,
          availableSeats: 4,
          heldSeats: 1,
          bookedSeats: 1,
          priceMinor: 20_000,
          freeBags: 1,
          maxBagWeightKg: 23,
        },
      ],
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  afterAll(() => t.close(), HOOK_TIMEOUT);

  async function seed(
    status: 'pending_payment' | 'confirmed' = 'pending_payment',
  ) {
    const passengerId = new Types.ObjectId();
    const booking = await bookings.create({
      userId: new Types.ObjectId(owner.id),
      status,
      tripType: 'one_way',
      segments: [
        {
          direction: 'outbound',
          flightId,
          cabinId,
          cabinClass: 'economy',
          airlineId: new Types.ObjectId(),
          flightNumber: 'MS100',
          departureAirportId: 'CAI',
          arrivalAirportId: 'DXB',
          departureAt: DEPARTURE,
          arrivalAt: new Date(DEPARTURE.getTime() + 3_600_000),
          fareMinor: 20_000,
          policy: {
            cancellationTiers: [],
            freeBags: 1,
            maxBagWeightKg: 23,
            extraBagPriceMinor: 0,
            maxExtraBagsPerPassenger: 0,
          },
        },
      ],
      passengers: [
        {
          _id: passengerId,
          type: 'adult',
          fullName: 'Seat Passenger',
          dateOfBirth: new Date('1990-01-01T00:00:00.000Z'),
          documentNumber: 'P1234567',
          extraBagCount: 0,
        },
      ],
      seatCount: 1,
      pricing: {
        fareTotalMinor: 20_000,
        baggageTotalMinor: 0,
        totalMinor: 20_000,
        currency: 'USD',
      },
      holdExpiresAt: DEADLINE,
      firstDepartureAt: DEPARTURE,
      lastDepartureAt: DEPARTURE,
    });
    return {
      id: booking._id.toHexString(),
      passengerId: passengerId.toHexString(),
    };
  }

  function choose(bookingId: string, passengerId: string, seatNumber = '1A') {
    return t
      .http()
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .set('Cookie', owner.cookie)
      .send({ flightId: flightId.toHexString(), passengerId, seatNumber });
  }

  it('registers the real source and assigns, reads, changes and releases an owned booking seat', async () => {
    const booking = await seed();
    const passengerId = booking.passengerId;
    const source = t.moduleRef.get(SeatableBookingRegistry).get();
    await expect(
      source.getSeatable(booking.id, owner.id),
    ).resolves.toMatchObject({
      id: booking.id,
      holdExpiresAt: DEADLINE,
      segments: [
        { flightId: flightId.toHexString(), cabinId: cabinId.toHexString() },
      ],
      passengers: [{ id: passengerId, type: 'adult' }],
    });
    const expected = [
      {
        flightId: flightId.toHexString(),
        cabinId: cabinId.toHexString(),
        passengerId,
        seatNumber: '1A',
      },
    ];
    await choose(booking.id, passengerId).expect(200, expected);
    await t
      .http()
      .get(`/api/flight-bookings/${booking.id}/seats`)
      .set('Cookie', owner.cookie)
      .expect(200, expected);
    await choose(booking.id, passengerId, '1B').expect(200);
    await t
      .http()
      .patch(`/api/flight-bookings/${booking.id}/seat`)
      .set('Cookie', owner.cookie)
      .send({ flightId: flightId.toHexString(), passengerId, seatNumber: null })
      .expect(200, []);
    expect(await assignments.countDocuments()).toBe(0);
  });

  it.each([UserRole.USER, UserRole.AIRLINE_MODERATOR, UserRole.ADMIN])(
    'returns 404 rather than 500 for a non-owner %s on both booking-seat routes',
    async (role) => {
      const booking = await seed();
      const stranger = await loginAs(t.connection, role);
      for (const response of [
        await t
          .http()
          .get(`/api/flight-bookings/${booking.id}/seats`)
          .set('Cookie', stranger.cookie),
        await t
          .http()
          .patch(`/api/flight-bookings/${booking.id}/seat`)
          .set('Cookie', stranger.cookie)
          .send({
            flightId: flightId.toHexString(),
            passengerId: booking.passengerId,
            seatNumber: '1A',
          }),
      ]) {
        expect(response.status).toBe(404);
        expect(response.body.code).toBe(ErrorCode.NotFound);
      }
    },
  );

  it('rejects an overdue pending hold exactly at the deadline without running the expiry job', async () => {
    const booking = await seed();
    const passengerId = booking.passengerId;
    vi.setSystemTime(new Date(DEADLINE.getTime() - 1));
    await choose(booking.id, passengerId).expect(200);
    vi.setSystemTime(DEADLINE);
    const response = await choose(booking.id, passengerId, '1B').expect(409);
    expect(response.body.code).toBe(ErrorCode.InvalidStatusTransition);
    expect((await bookings.findById(booking.id).lean())?.status).toBe(
      'pending_payment',
    );
  });

  it('does not retain an assignment when the hold deadline passes while the write is in flight', async () => {
    const booking = await seed();
    const source = t.moduleRef.get(SeatableBookingRegistry).get();
    const getSeatable = source.getSeatable.bind(source);
    vi.spyOn(source, 'getSeatable')
      .mockImplementationOnce(getSeatable)
      .mockImplementationOnce(async (...args) => {
        const value = await getSeatable(...args);
        vi.setSystemTime(DEADLINE);
        return value;
      });
    vi.setSystemTime(new Date(DEADLINE.getTime() - 1));
    const response = await choose(booking.id, booking.passengerId).expect(409);
    expect(response.body.code).toBe(ErrorCode.InvalidStatusTransition);
    expect(await assignments.countDocuments()).toBe(0);
  });

  it('never lets an overdue hold steal a confirmed passenger seat during concurrent selection', async () => {
    const overdue = await seed();
    const confirmed = await seed('confirmed');
    vi.setSystemTime(DEADLINE);
    const results = await Promise.allSettled([
      choose(overdue.id, overdue.passengerId).expect(409),
      choose(confirmed.id, confirmed.passengerId).expect(200),
    ]);
    expect(results.every((result) => result.status === 'fulfilled')).toBe(true);
    const seats = await assignments.find().lean();
    expect(seats).toHaveLength(1);
    expect(seats[0].bookingId.toHexString()).toBe(confirmed.id);
    const flight = await flights.findById(flightId).lean();
    expect(flight?.cabins[0]).toMatchObject({
      totalSeats: 6,
      availableSeats: 4,
      heldSeats: 1,
      bookedSeats: 1,
    });
  });
});
