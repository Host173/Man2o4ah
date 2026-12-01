import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { FakeSeatableBooking } from '../../../test/fakes/seatable-booking.fake.js';
import { clearCollections } from '../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../test/support/mongo-memory.js';
import { createTestApp, type TestApp } from '../../../test/support/test-app.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { Events } from '../../common/events/events.js';
import { FlightsModule } from './flights.module.js';
import type { SeatableBooking } from './ports/seatable-booking.port.js';
import { SeatableBookingRegistry } from './ports/seatable-booking.registry.js';
import { Flight } from './schemas/flight.schema.js';
import { SeatAssignment } from './schemas/seat-assignment.schema.js';
import { MAX_SELECTABLE_SEATS } from './seat-map.js';
import { SeatSelectionService } from './seat-selection.service.js';

describe('SeatSelectionService integration (FLT-28)', () => {
  let t: TestApp;
  let service: SeatSelectionService;
  let flights: Model<Flight>;
  let assignments: Model<SeatAssignment>;
  const bookings = new FakeSeatableBooking();
  const userId = new Types.ObjectId().toHexString();

  beforeAll(async () => {
    t = await createTestApp({ imports: [FlightsModule] });
    t.moduleRef.get(SeatableBookingRegistry).register(bookings);
    service = t.moduleRef.get(SeatSelectionService);
    flights = t.moduleRef.get<Model<Flight>>(getModelToken(Flight.name));
    assignments = t.moduleRef.get<Model<SeatAssignment>>(
      getModelToken(SeatAssignment.name),
    );
  }, HOOK_TIMEOUT);
  beforeEach(async () => {
    await clearCollections(t.connection);
    bookings.clear();
    vi.restoreAllMocks();
  });
  afterAll(() => t.close(), HOOK_TIMEOUT);

  interface FlightSeed {
    id: string;
    economyId: string;
    businessId: string;
  }

  async function createFlight(
    options: {
      status?: 'scheduled' | 'cancelled' | 'departed';
      departureAt?: Date;
      economySeats?: number;
    } = {},
  ): Promise<FlightSeed> {
    const id = new Types.ObjectId();
    const economyId = new Types.ObjectId();
    const businessId = new Types.ObjectId();
    const departureAt =
      options.departureAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000);
    const economySeats = options.economySeats ?? 8;
    await flights.create({
      _id: id,
      airlineId: new Types.ObjectId(),
      flightNumber: `MS-${id.toHexString()}`,
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureAt,
      arrivalAt: new Date(departureAt.getTime() + 60 * 60 * 1000),
      departureLocalDate: departureAt.toISOString().slice(0, 10),
      durationMinutes: 60,
      status: options.status ?? 'scheduled',
      hasBookings: true,
      cabins: [
        {
          _id: economyId,
          cabinClass: 'economy',
          totalSeats: economySeats,
          availableSeats: economySeats - 2,
          heldSeats: 2,
          bookedSeats: 0,
          priceMinor: 20000,
          freeBags: 1,
          maxBagWeightKg: 23,
        },
        {
          _id: businessId,
          cabinClass: 'business',
          totalSeats: 4,
          availableSeats: 4,
          heldSeats: 0,
          bookedSeats: 0,
          priceMinor: 90000,
          freeBags: 2,
          maxBagWeightKg: 32,
        },
      ],
    });
    return {
      id: id.toHexString(),
      economyId: economyId.toHexString(),
      businessId: businessId.toHexString(),
    };
  }

  function booking(
    flight: FlightSeed,
    overrides: Partial<SeatableBooking> = {},
  ): SeatableBooking {
    const value: SeatableBooking = {
      id: new Types.ObjectId().toHexString(),
      status: 'pending_payment',
      holdExpiresAt: new Date(Date.now() + 600_000),
      segments: [{ flightId: flight.id, cabinId: flight.economyId }],
      passengers: [
        { id: new Types.ObjectId().toHexString(), type: 'adult' },
        { id: new Types.ObjectId().toHexString(), type: 'child' },
        { id: new Types.ObjectId().toHexString(), type: 'infant' },
      ],
      ...overrides,
    };
    bookings.set(userId, value);
    return value;
  }

  function select(
    value: SeatableBooking,
    seatNumber: string | null,
    passenger = 0,
    flightId = value.segments[0].flightId,
  ) {
    return service.selectSeat(value.id, userId, {
      flightId,
      passengerId: value.passengers[passenger].id,
      seatNumber,
    });
  }

  async function availability(flightId: string, cabin = 0) {
    const map = await service.getSeatMap(flightId);
    return Object.fromEntries(
      map.cabins[cabin].seats.map((seat) => [seat.seatNumber, seat.available]),
    );
  }

  it('lists every seat of every cabin as free on a new flight', async () => {
    const flight = await createFlight();
    const map = await service.getSeatMap(flight.id);
    expect(map.flightId).toBe(flight.id);
    expect(map.cabins).toEqual([
      expect.objectContaining({
        cabinId: flight.economyId,
        cabinClass: 'economy',
        seatsPerRow: 6,
        seatSelection: true,
      }),
      expect.objectContaining({
        cabinId: flight.businessId,
        cabinClass: 'business',
        seatsPerRow: 4,
        seatSelection: true,
      }),
    ]);
    expect(map.cabins[0].seats).toHaveLength(8);
    expect(map.cabins[1].seats.map((seat) => seat.seatNumber)).toEqual([
      '1A',
      '1B',
      '1C',
      '1D',
    ]);
    expect(
      map.cabins.flatMap((cabin) => cabin.seats).every((s) => s.available),
    ).toBe(true);
  });

  it('assigns a seat, shows it taken only in its own cabin, and leaves the seat counters alone', async () => {
    const flight = await createFlight();
    const value = booking(flight);
    const before = await flights.findById(flight.id).lean().exec();

    const seats = await select(value, '2B');

    expect(seats).toEqual([
      {
        flightId: flight.id,
        cabinId: flight.economyId,
        passengerId: value.passengers[0].id,
        seatNumber: '2B',
      },
    ]);
    expect(await service.getBookingSeats(value.id, userId)).toEqual(seats);
    expect((await availability(flight.id, 0))['2B']).toBe(false);
    expect((await availability(flight.id, 1))['1A']).toBe(true);
    const after = await flights.findById(flight.id).lean().exec();
    expect(after?.cabins).toEqual(before?.cabins);
  });

  it('frees the old seat when a passenger changes seat', async () => {
    const flight = await createFlight();
    const value = booking(flight);
    await select(value, '1A');
    const seats = await select(value, '1C');

    expect(seats.map((seat) => seat.seatNumber)).toEqual(['1C']);
    const free = await availability(flight.id);
    expect(free['1A']).toBe(true);
    expect(free['1C']).toBe(false);
    expect(await assignments.countDocuments()).toBe(1);
  });

  it('keeps the same seat when it is chosen again', async () => {
    const flight = await createFlight();
    const value = booking(flight);
    await select(value, '1A');
    expect((await select(value, '1A')).map((s) => s.seatNumber)).toEqual([
      '1A',
    ]);
  });

  it('releases a seat with null, and releasing again is harmless', async () => {
    const flight = await createFlight();
    const value = booking(flight);
    await select(value, '1A');
    await select(value, '1B', 1);

    expect(await select(value, null)).toEqual([
      expect.objectContaining({
        passengerId: value.passengers[1].id,
        seatNumber: '1B',
      }),
    ]);
    expect((await select(value, null)).length).toBe(1);
    expect((await availability(flight.id))['1A']).toBe(true);
  });

  it('refuses a seat that another booking already took (409 SEATS_UNAVAILABLE)', async () => {
    const flight = await createFlight();
    const first = booking(flight);
    const second = booking(flight);
    await select(first, '1A');

    await expect(select(second, '1A')).rejects.toMatchObject({
      response: { code: ErrorCode.SeatsUnavailable },
    });
    expect(await service.getBookingSeats(second.id, userId)).toEqual([]);
  });

  it('gives one seat to exactly one of six concurrent requests', async () => {
    const flight = await createFlight();
    const contenders = Array.from({ length: 6 }, () => booking(flight));

    const results = await Promise.allSettled(
      contenders.map((value) => select(value, '1A')),
    );

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(rejected).toHaveLength(5);
    for (const result of rejected) {
      expect(result.reason).toMatchObject({
        response: { code: ErrorCode.SeatsUnavailable },
      });
    }
    expect(
      await assignments.countDocuments({
        flightId: flight.id,
        seatNumber: '1A',
      }),
    ).toBe(1);
  });

  it('leaves one passenger with exactly one seat when two changes race', async () => {
    const flight = await createFlight();
    const value = booking(flight);

    const results = await Promise.allSettled(
      ['1A', '1B', '1C', '1D'].map((seatNumber) => select(value, seatNumber)),
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({
          response: { code: ErrorCode.ConcurrentChange },
        });
      }
    }
    expect(results.some((r) => r.status === 'fulfilled')).toBe(true);
    expect(
      await assignments.countDocuments({
        passengerId: new Types.ObjectId(value.passengers[0].id),
      }),
    ).toBe(1);
  });

  it('lets a confirmed booking choose a seat', async () => {
    const flight = await createFlight();
    const value = booking(flight, { status: 'confirmed' });
    expect(await select(value, '1A')).toHaveLength(1);
  });

  it.each(['expired', 'cancelled', 'completed'] as const)(
    'refuses a %s booking (409 INVALID_STATUS_TRANSITION), also for a release',
    async (status) => {
      const flight = await createFlight();
      const value = booking(flight, { status });
      await expect(select(value, '1A')).rejects.toMatchObject({
        response: { code: ErrorCode.InvalidStatusTransition },
      });
      await expect(select(value, null)).rejects.toMatchObject({
        response: { code: ErrorCode.InvalidStatusTransition },
      });
    },
  );

  it.each([
    ['cancelled', { status: 'cancelled' as const }],
    ['departed', { status: 'departed' as const }],
    ['past its departure', { departureAt: new Date(Date.now() - 60_000) }],
  ])(
    'refuses a seat on a flight that is %s (409 INVALID_STATUS_TRANSITION)',
    async (_name, options) => {
      const flight = await createFlight(options);
      const value = booking(flight);
      await expect(select(value, '1A')).rejects.toMatchObject({
        response: { code: ErrorCode.InvalidStatusTransition },
      });
      expect(await assignments.countDocuments()).toBe(0);
    },
  );

  it.each([
    ['2C', 'one past the last seat of an 8-seat cabin'],
    ['1G', 'a letter the cabin does not have'],
    ['99A', 'a row the cabin does not have'],
  ])('refuses %s, %s (400 seatNumber)', async (seatNumber) => {
    const flight = await createFlight();
    const value = booking(flight);
    await expect(select(value, seatNumber)).rejects.toMatchObject({
      response: {
        code: ErrorCode.ValidationFailed,
        details: [expect.objectContaining({ field: 'seatNumber' })],
      },
    });
  });

  it('accepts the last seat of the cabin', async () => {
    const flight = await createFlight();
    expect(await select(booking(flight), '2B')).toHaveLength(1);
  });

  it('refuses a business seat letter in a booking held in business', async () => {
    const flight = await createFlight();
    const value = booking(flight, {
      segments: [{ flightId: flight.id, cabinId: flight.businessId }],
    });
    await expect(select(value, '1E')).rejects.toMatchObject({
      response: { details: [expect.objectContaining({ field: 'seatNumber' })] },
    });
    expect((await select(value, '1D'))[0].cabinId).toBe(flight.businessId);
  });

  it('refuses an infant, who takes no seat (400 passengerId)', async () => {
    const flight = await createFlight();
    await expect(select(booking(flight), '1A', 2)).rejects.toMatchObject({
      response: {
        code: ErrorCode.ValidationFailed,
        details: [expect.objectContaining({ field: 'passengerId' })],
      },
    });
  });

  it('accepts flight and passenger IDs written in uppercase hex', async () => {
    const flight = await createFlight();
    const value = booking(flight);
    const seats = await service.selectSeat(value.id, userId, {
      flightId: flight.id.toUpperCase(),
      passengerId: value.passengers[0].id.toUpperCase(),
      seatNumber: '1A',
    });
    expect(seats).toEqual([
      expect.objectContaining({
        flightId: flight.id,
        passengerId: value.passengers[0].id,
        seatNumber: '1A',
      }),
    ]);
  });

  it('refuses a flight or a passenger that is not part of the booking (400)', async () => {
    const flight = await createFlight();
    const other = await createFlight();
    const value = booking(flight);
    await expect(select(value, '1A', 0, other.id)).rejects.toMatchObject({
      response: { details: [expect.objectContaining({ field: 'flightId' })] },
    });
    await expect(
      service.selectSeat(value.id, userId, {
        flightId: flight.id,
        passengerId: new Types.ObjectId().toHexString(),
        seatNumber: '1A',
      }),
    ).rejects.toMatchObject({
      response: {
        details: [expect.objectContaining({ field: 'passengerId' })],
      },
    });
  });

  it('answers 404 for another user’s booking and changes nothing', async () => {
    const flight = await createFlight();
    const value = booking(flight);
    const stranger = new Types.ObjectId().toHexString();
    await expect(
      service.selectSeat(value.id, stranger, {
        flightId: flight.id,
        passengerId: value.passengers[0].id,
        seatNumber: '1A',
      }),
    ).rejects.toMatchObject({ response: { code: ErrorCode.NotFound } });
    await expect(
      service.getBookingSeats(value.id, stranger),
    ).rejects.toMatchObject({ response: { code: ErrorCode.NotFound } });
    expect(await assignments.countDocuments()).toBe(0);
  });

  it('answers 404 when the booked flight or cabin no longer exists', async () => {
    const flight = await createFlight();
    const value = booking(flight, {
      segments: [
        { flightId: flight.id, cabinId: new Types.ObjectId().toHexString() },
      ],
    });
    await expect(select(value, '1A')).rejects.toMatchObject({
      response: { code: ErrorCode.NotFound },
    });
  });

  it('answers 404 for an unknown or malformed flight on the seat map', async () => {
    await expect(
      service.getSeatMap(new Types.ObjectId().toHexString()),
    ).rejects.toMatchObject({ response: { code: ErrorCode.NotFound } });
    await expect(service.getSeatMap('not-an-id')).rejects.toMatchObject({
      response: { code: ErrorCode.NotFound },
    });
  });

  it('gives a round-trip passenger one seat on each flight', async () => {
    const outbound = await createFlight();
    const inbound = await createFlight();
    const value = booking(outbound, {
      segments: [
        { flightId: outbound.id, cabinId: outbound.economyId },
        { flightId: inbound.id, cabinId: inbound.economyId },
      ],
    });
    await select(value, '1A', 0, outbound.id);
    const seats = await select(value, '2A', 0, inbound.id);
    expect(seats).toHaveLength(2);
    expect(seats.map((s) => [s.flightId, s.seatNumber])).toEqual(
      expect.arrayContaining([
        [outbound.id, '1A'],
        [inbound.id, '2A'],
      ]),
    );
  });

  it('has no seat map for a cabin larger than MAX_SELECTABLE_SEATS', async () => {
    const flight = await createFlight({
      economySeats: MAX_SELECTABLE_SEATS + 1,
    });
    const map = await service.getSeatMap(flight.id);
    expect(map.cabins[0]).toMatchObject({ seatSelection: false, seats: [] });
    await expect(select(booking(flight), '1A')).rejects.toMatchObject({
      response: { details: [expect.objectContaining({ field: 'seatNumber' })] },
    });
  });

  it('undoes the seat when the booking expires while it is being saved', async () => {
    const flight = await createFlight();
    const value = booking(flight);
    const expired = { ...value, status: 'expired' as const };
    vi.spyOn(bookings, 'getSeatable')
      .mockResolvedValueOnce(structuredClone(value))
      .mockResolvedValueOnce(expired);

    await expect(select(value, '1A')).rejects.toMatchObject({
      response: { code: ErrorCode.InvalidStatusTransition },
    });
    expect(await assignments.countDocuments()).toBe(0);
  });

  it.each([0, 1])(
    'removes a saved seat %i ms past departure even while the flight is still scheduled',
    async (pastDepartureBy) => {
      const departureAt = new Date(Date.now() + 60_000);
      const flight = await createFlight({ departureAt });
      const value = booking(flight, { status: 'confirmed' });
      vi.spyOn(Date, 'now').mockReturnValue(departureAt.getTime() - 1);
      vi.spyOn(bookings, 'getSeatable')
        .mockResolvedValueOnce(structuredClone(value))
        .mockImplementationOnce(async () => {
          expect(await assignments.countDocuments()).toBe(1);
          vi.spyOn(Date, 'now').mockReturnValue(
            departureAt.getTime() + pastDepartureBy,
          );
          return value;
        });

      await expect(select(value, '1A')).rejects.toMatchObject({
        response: { code: ErrorCode.InvalidStatusTransition },
      });
      expect(await assignments.countDocuments()).toBe(0);
    },
  );

  it.each(['cancelled', 'departed'] as const)(
    'removes a saved seat when the flight becomes %s during the write',
    async (status) => {
      const flight = await createFlight();
      const value = booking(flight, { status: 'confirmed' });
      vi.spyOn(bookings, 'getSeatable')
        .mockResolvedValueOnce(structuredClone(value))
        .mockImplementationOnce(async () => {
          expect(await assignments.countDocuments()).toBe(1);
          await flights
            .updateOne({ _id: flight.id }, { $set: { status } })
            .exec();
          return value;
        });

      await expect(select(value, '1A')).rejects.toMatchObject({
        response: { code: ErrorCode.InvalidStatusTransition },
      });
      expect(await assignments.countDocuments()).toBe(0);
    },
  );

  it.each([0, 1])(
    'rejects a pending hold %i ms past its deadline even when its status has not changed',
    async (overdueBy) => {
      const flight = await createFlight();
      const value = booking(flight);
      const deadline = Date.now();
      const overdue = { ...value, holdExpiresAt: new Date(deadline) };
      bookings.set(userId, overdue);
      vi.spyOn(Date, 'now').mockReturnValue(deadline + overdueBy);

      await expect(select(value, '1A')).rejects.toMatchObject({
        response: { code: ErrorCode.InvalidStatusTransition },
      });
      expect(await assignments.countDocuments()).toBe(0);
    },
  );

  it('removes a saved seat when the deadline passes without a status transition', async () => {
    const flight = await createFlight();
    const value = booking(flight);
    const deadline = Date.now() + 60_000;
    vi.spyOn(Date, 'now').mockReturnValue(deadline - 1);
    vi.spyOn(bookings, 'getSeatable')
      .mockResolvedValueOnce({ ...value, holdExpiresAt: new Date(deadline) })
      .mockImplementationOnce(async () => {
        vi.spyOn(Date, 'now').mockReturnValue(deadline);
        return { ...value, holdExpiresAt: new Date(deadline) };
      });

    await expect(select(value, '1A')).rejects.toMatchObject({
      response: { code: ErrorCode.InvalidStatusTransition },
    });
    expect(await assignments.countDocuments()).toBe(0);
  });

  it.each([Events.FlightBookingExpired, Events.FlightBookingCancelled])(
    'frees only that booking’s seats on %s, and a repeated event is harmless',
    async (event) => {
      const flight = await createFlight();
      const ended = booking(flight);
      const kept = booking(flight);
      await select(ended, '1A');
      await select(ended, '1B', 1);
      await select(kept, '1C');
      const payload = { bookingId: ended.id, userId, reference: 'FBABC123' };

      const emitter = t.moduleRef.get(EventEmitter2);
      await emitter.emitAsync(event, payload);
      await emitter.emitAsync(event, payload);

      expect(await service.getBookingSeats(ended.id, userId)).toEqual([]);
      expect(await service.getBookingSeats(kept.id, userId)).toHaveLength(1);
      expect((await availability(flight.id))['1A']).toBe(true);
    },
  );

  it('logs instead of throwing when releasing the seats fails', async () => {
    const logged = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(service, 'releaseBooking').mockRejectedValueOnce(
      new Error('database down'),
    );
    await expect(
      service.onBookingExpired({
        bookingId: new Types.ObjectId().toHexString(),
        userId,
      }),
    ).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining('Could not release the seats'),
      expect.any(String),
    );
  });

  it('ignores a malformed booking ID in an event', async () => {
    expect(await service.releaseBooking('not-an-id')).toBe(0);
  });
});
