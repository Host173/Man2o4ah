import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { FakeFxService } from '../../../test/fakes/fx.fake.js';
import { FakeReferenceDataService } from '../../../test/fakes/reference-data.fake.js';
import { loginAs } from '../../../test/support/auth.js';
import { clearCollections } from '../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../test/support/mongo-memory.js';
import { createTestApp, type TestApp } from '../../../test/support/test-app.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { User, UserRole } from '../accounts/schemas/user.schema.js';
import { FxService } from '../fx/fx.service.js';
import { ReferenceDataService } from '../reference-data/reference-data.service.js';
import { ItinerariesModule } from './itineraries.module.js';
import { ItineraryBookingRegistry } from './ports/itinerary-booking.registry.js';
import { Itinerary } from './schemas/itinerary.schema.js';

describe('Booking links HTTP API (ITN-27)', () => {
  let t: TestApp;
  let cookie: string;
  let userId: string;
  let itineraryId: string;
  let dayIds: string[];
  let flightId: string;
  let hotelId: string;
  const bookings = new Map<
    string,
    {
      userId: string;
      status:
        'confirmed' | 'completed' | 'pending_payment' | 'expired' | 'cancelled';
      amountMinor: number;
      currency: string;
    }
  >();
  const getBooking = vi.fn(async (id: string, ownerId: string) => {
    const booking = bookings.get(id);
    if (!booking || booking.userId !== ownerId) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Booking not found',
      });
    }
    return {
      status: booking.status,
      amountMinor: booking.amountMinor,
      currency: booking.currency,
    };
  });

  beforeAll(async () => {
    t = await createTestApp({
      imports: [ItinerariesModule],
      providers: [
        {
          provide: FxService,
          useValue: new FakeFxService({
            rates: { USD: 1, EGP: 50 },
            rateDate: '2026-12-01',
          }),
        },
      ],
      override: (builder) =>
        builder
          .overrideProvider(ReferenceDataService)
          .useValue(new FakeReferenceDataService()),
    });
    const registry = t.moduleRef.get(ItineraryBookingRegistry);
    registry.register({ bookingType: 'flight', getBooking });
    registry.register({ bookingType: 'hotel', getBooking });
  }, HOOK_TIMEOUT);

  beforeEach(async () => {
    await clearCollections(t.connection);
    bookings.clear();
    getBooking.mockClear();
    const user = await loginAs(t.connection, UserRole.USER);
    cookie = user.cookie;
    userId = user.id;
    await t.moduleRef
      .get<Model<User>>(getModelToken(User.name))
      .findByIdAndUpdate(userId, { preferredCurrency: 'EGP' });
    const itinerary = await t
      .http()
      .post('/api/itineraries')
      .set('Cookie', cookie)
      .send({
        title: 'Linked trip',
        countryCodes: ['EG'],
        startDate: '2027-04-01',
      })
      .expect(201);
    itineraryId = itinerary.body._id;
    dayIds = [];
    for (const cityId of ['cairo', 'dubai']) {
      const day = await t
        .http()
        .post(`/api/itineraries/${itineraryId}/days`)
        .set('Cookie', cookie)
        .send({ cityId })
        .expect(201);
      dayIds.push(day.body._id);
    }
    flightId = new Types.ObjectId().toHexString();
    hotelId = new Types.ObjectId().toHexString();
    bookings.set(flightId, {
      userId,
      status: 'confirmed',
      amountMinor: 12345,
      currency: 'USD',
    });
    bookings.set(hotelId, {
      userId,
      status: 'completed',
      amountMinor: 20000,
      currency: 'USD',
    });
  });

  afterAll(() => t.close(), HOOK_TIMEOUT);

  const link = (input: object, session = cookie) =>
    t
      .http()
      .post(`/api/itineraries/${itineraryId}/bookings`)
      .set('Cookie', session)
      .send(input);
  const flight = () => ({
    dayId: dayIds[0],
    bookingType: 'flight',
    bookingId: flightId,
  });
  const trip = async () =>
    (
      await t
        .http()
        .get(`/api/itineraries/${itineraryId}`)
        .set('Cookie', cookie)
        .expect(200)
    ).body;
  const summary = async (id = itineraryId, session = cookie) =>
    (
      await t
        .http()
        .get(`/api/itineraries/${id}/budget-summary`)
        .set('Cookie', session)
        .expect(200)
    ).body;

  it('links confirmed flights and completed hotels using immutable server prices and correct budget categories', async () => {
    const linked = (await link(flight()).expect(201)).body;
    expect(linked).toEqual({
      _id: expect.stringMatching(/^[0-9a-f]{24}$/),
      bookingId: flightId,
      bookingType: 'flight',
      amountMinor: 12345,
      currency: 'USD',
    });
    await link({
      dayId: dayIds[1],
      bookingType: 'hotel',
      bookingId: hotelId,
    }).expect(201);
    expect((await trip()).days[0].bookings).toEqual([linked]);
    const result = await summary();
    expect(result.total).toEqual({ amountMinor: 1617250, currency: 'EGP' });
    expect(result.byCategory.intercity_transport.amountMinor).toBe(617250);
    expect(result.byCategory.accommodation.amountMinor).toBe(1000000);
    expect(
      result.byDay.map(
        (day: { total: { amountMinor: number } }) => day.total.amountMinor,
      ),
    ).toEqual([617250, 1000000]);
    bookings.set(flightId, {
      userId,
      status: 'cancelled',
      amountMinor: 1,
      currency: 'USD',
    });
    expect((await summary()).total).toEqual(result.total);
    expect((await trip()).days[0].bookings).toEqual([linked]);
  });

  it.each(['pending_payment', 'expired', 'cancelled'] as const)(
    'rejects a %s booking without changing the budget',
    async (status) => {
      bookings.set(flightId, { ...bookings.get(flightId)!, status });
      const response = await link(flight()).expect(409);
      expect(response.body.code).toBe(ErrorCode.InvalidStatusTransition);
      expect((await summary()).total.amountMinor).toBe(0);
    },
  );

  it('requires login and the registered-user role', async () => {
    await t
      .http()
      .post(`/api/itineraries/${itineraryId}/bookings`)
      .send(flight())
      .expect(401);
    const admin = await loginAs(t.connection, UserRole.ADMIN);
    expect((await link(flight(), admin.cookie).expect(403)).body.code).toBe(
      ErrorCode.ForbiddenRole,
    );
    expect(getBooking).not.toHaveBeenCalled();
  });

  it('hides other users itineraries and bookings, and rejects missing days and bookings', async () => {
    const other = await loginAs(t.connection, UserRole.USER);
    expect((await link(flight(), other.cookie).expect(404)).body.code).toBe(
      ErrorCode.NotFound,
    );
    expect(getBooking).not.toHaveBeenCalled();
    await link({
      ...flight(),
      dayId: new Types.ObjectId().toHexString(),
    }).expect(404);
    expect(getBooking).not.toHaveBeenCalled();
    bookings.set(flightId, { ...bookings.get(flightId)!, userId: other.id });
    expect((await link(flight()).expect(404)).body.code).toBe(
      ErrorCode.NotFound,
    );
    await link({
      ...flight(),
      bookingId: new Types.ObjectId().toHexString(),
    }).expect(404);
    expect((await summary()).total.amountMinor).toBe(0);
  });

  it.each([
    {},
    { dayId: 'bad' },
    { bookingId: 'bad' },
    { bookingType: 'train' },
    { bookingType: null },
    { bookingId: null },
    { amountMinor: 1 },
    { currency: 'EGP' },
    { userId: 'forged' },
  ])(
    'validates every field and rejects client-owned pricing %j',
    async (invalid) => {
      const input = Object.keys(invalid).length
        ? { ...flight(), ...invalid }
        : {};
      expect((await link(input).expect(400)).body.code).toBe(
        ErrorCode.ValidationFailed,
      );
      expect(getBooking).not.toHaveBeenCalled();
    },
  );

  it('atomically rejects duplicate links across days, including concurrent requests', async () => {
    const responses = await Promise.all([
      link(flight()),
      link({ ...flight(), dayId: dayIds[1] }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);
    expect(
      responses.find((response) => response.status === 409)!.body.code,
    ).toBe(ErrorCode.Conflict);
    const saved = await trip();
    expect(
      saved.days.flatMap((day: { bookings?: unknown[] }) => day.bookings ?? []),
    ).toHaveLength(1);
    expect((await summary()).total.amountMinor).toBe(617250);
    await link(flight()).expect(409);
  });

  it('keeps links with day IDs on reorder and removes their costs on day deletion', async () => {
    await link(flight()).expect(201);
    await t
      .http()
      .patch(`/api/itineraries/${itineraryId}/days/reorder`)
      .set('Cookie', cookie)
      .send({ dayIds: [...dayIds].reverse() })
      .expect(200);
    const reordered = await summary();
    expect(
      reordered.byDay.map(
        (day: { total: { amountMinor: number } }) => day.total.amountMinor,
      ),
    ).toEqual([0, 617250]);
    await t
      .http()
      .delete(`/api/itineraries/${itineraryId}/days/${dayIds[0]}`)
      .set('Cookie', cookie)
      .expect(204);
    expect((await summary()).total.amountMinor).toBe(0);
  });

  it('does not resurrect a day deleted while booking ownership is checked', async () => {
    getBooking.mockImplementationOnce(async (id, ownerId) => {
      await t
        .http()
        .delete(`/api/itineraries/${itineraryId}/days/${dayIds[0]}`)
        .set('Cookie', cookie)
        .expect(204);
      const booking = bookings.get(id)!;
      expect(ownerId).toBe(userId);
      return booking;
    });
    await link(flight()).expect(404);
    expect((await trip()).days).toHaveLength(1);
    expect((await summary()).total.amountMinor).toBe(0);
  });

  it('redacts booking IDs publicly and clones independent detached costs', async () => {
    const linked = (await link(flight()).expect(201)).body;
    await t
      .http()
      .patch(`/api/itineraries/${itineraryId}`)
      .set('Cookie', cookie)
      .send({ visibility: 'public' })
      .expect(200);
    const publicTrip = (
      await t.http().get(`/api/itineraries/public/${itineraryId}`).expect(200)
    ).body;
    expect(publicTrip.days[0].bookings).toEqual([
      {
        _id: linked._id,
        bookingType: 'flight',
        amountMinor: 12345,
        currency: 'USD',
      },
    ]);
    expect(JSON.stringify(publicTrip)).not.toContain(flightId);
    expect(publicTrip.budget.total.amountMinor).toBe(12345);
    const other = await loginAs(t.connection, UserRole.USER);
    const cloned = (
      await t
        .http()
        .post(`/api/itineraries/${itineraryId}/clone`)
        .set('Cookie', other.cookie)
        .expect(201)
    ).body;
    expect(cloned.days[0].bookings[0]).toEqual({
      _id: expect.any(String),
      bookingType: 'flight',
      amountMinor: 12345,
      currency: 'USD',
    });
    expect(cloned.days[0].bookings[0]._id).not.toBe(linked._id);
    const model = t.moduleRef.get<Model<Itinerary>>(
      getModelToken(Itinerary.name),
    );
    const persistedClone = await model.findById(cloned._id).lean();
    expect(JSON.stringify(persistedClone)).not.toContain(flightId);
    expect((await summary(cloned._id, other.cookie)).total.amountMinor).toBe(
      12345,
    );
    await t
      .http()
      .delete(`/api/itineraries/${itineraryId}`)
      .set('Cookie', cookie)
      .expect(204);
    expect((await summary(cloned._id, other.cookie)).total.amountMinor).toBe(
      12345,
    );
  });

  it('documents the endpoint, input and response in Swagger', () => {
    const document = SwaggerModule.createDocument(
      t.app,
      new DocumentBuilder().build(),
    );
    const operation = document.paths['/api/itineraries/{id}/bookings']?.post;
    expect(operation?.summary).toContain('ITN-27');
    expect(operation?.responses['201']).toBeDefined();
    expect(operation?.responses['403']).toBeDefined();
    expect(
      document.components?.schemas?.LinkItineraryBookingDto?.required,
    ).toEqual(expect.arrayContaining(['dayId', 'bookingType', 'bookingId']));
  });
});
