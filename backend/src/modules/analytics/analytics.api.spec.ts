import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FakeFlightBookingsService } from '../../../test/fakes/flight-bookings.fake.js';
import { FakeHotelBookingsService } from '../../../test/fakes/hotel-bookings.fake.js';
import { loginAs } from '../../../test/support/auth.js';
import { clearCollections } from '../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../test/support/mongo-memory.js';
import { createTestApp } from '../../../test/support/test-app.js';
import type { TestApp } from '../../../test/support/test-app.js';
import { BookingType } from '../../common/database/booking-type.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UserRole } from '../accounts/schemas/user.schema.js';
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service.js';
import type { FlightBookingAdminView } from '../flight-bookings/flight-bookings.types.js';
import { HotelBookingsService } from '../hotel-bookings/hotel-bookings.service.js';
import type { HotelReservationAdminView } from '../hotel-bookings/hotel-bookings.types.js';
import { AnalyticsModule } from './analytics.module.js';

const ITEM_KEYS = [
  'bookings',
  'cancelled',
  'completed',
  'confirmed',
  'providerId',
  'providerType',
  'revenueMinor',
];

const SUMMARY_KEYS = ['bookings', 'currency', 'from', 'revenueMinor', 'to'];

function makeId(hex: string): string {
  return hex.repeat(24).slice(0, 24);
}

const IDS = {
  pTop: makeId('1'),
  pTieLowId: makeId('2'),
  pTieHighId: makeId('3'),
  pMoreBookings: makeId('4'),
  pCancelled: makeId('5'),
};

const FLIGHT_SEED: FlightBookingAdminView[] = [
  {
    bookingType: BookingType.FLIGHT,
    bookingId: makeId('a1'),
    reference: 'REF-1',
    userId: makeId('u1'),
    providerId: IDS.pTop,
    startAt: new Date('2026-12-01T10:00:00.000Z'),
    endAt: new Date('2026-12-01T12:00:00.000Z'),
    totalMinor: 50000,
    currency: 'USD',
    status: 'confirmed',
    createdAt: new Date('2026-11-12T10:00:00.000Z'),
  },
  {
    bookingType: BookingType.FLIGHT,
    bookingId: makeId('a2'),
    reference: 'REF-2',
    userId: makeId('u2'),
    providerId: IDS.pTieLowId,
    startAt: new Date('2026-12-02T10:00:00.000Z'),
    endAt: new Date('2026-12-02T12:00:00.000Z'),
    totalMinor: 20000,
    currency: 'USD',
    status: 'completed',
    createdAt: new Date('2026-11-12T11:00:00.000Z'),
  },
  {
    bookingType: BookingType.FLIGHT,
    bookingId: makeId('a3'),
    reference: 'REF-3',
    userId: makeId('u3'),
    providerId: IDS.pTieHighId,
    startAt: new Date('2026-12-03T10:00:00.000Z'),
    endAt: new Date('2026-12-03T12:00:00.000Z'),
    totalMinor: 20000,
    currency: 'USD',
    status: 'confirmed',
    createdAt: new Date('2026-11-12T12:00:00.000Z'),
  },
];

const HOTEL_SEED: HotelReservationAdminView[] = [
  // Same revenue (20000) as pTieLowId & pTieHighId, but 2 bookings -> sorts ahead of both
  {
    bookingType: BookingType.HOTEL,
    bookingId: makeId('b1'),
    reference: 'HREF-1',
    userId: makeId('u4'),
    providerId: IDS.pMoreBookings,
    startAt: new Date('2026-12-04T15:00:00.000Z'),
    endAt: new Date('2026-12-06T11:00:00.000Z'),
    totalMinor: 20000,
    currency: 'USD',
    status: 'confirmed',
    createdAt: new Date('2026-11-12T13:00:00.000Z'),
  },
  {
    bookingType: BookingType.HOTEL,
    bookingId: makeId('b2'),
    reference: 'HREF-2',
    userId: makeId('u5'),
    providerId: IDS.pMoreBookings,
    startAt: new Date('2026-12-05T15:00:00.000Z'),
    endAt: new Date('2026-12-06T11:00:00.000Z'),
    totalMinor: 10000,
    currency: 'USD',
    status: 'cancelled',
    createdAt: new Date('2026-11-12T14:00:00.000Z'),
  },
  {
    bookingType: BookingType.HOTEL,
    bookingId: makeId('b3'),
    reference: 'HREF-3',
    userId: makeId('u6'),
    providerId: IDS.pCancelled,
    startAt: new Date('2026-12-07T15:00:00.000Z'),
    endAt: new Date('2026-12-09T11:00:00.000Z'),
    totalMinor: 15000,
    currency: 'USD',
    status: 'cancelled',
    createdAt: new Date('2026-11-12T15:00:00.000Z'),
  },
];

describe('Admin Analytics API (BON-01)', () => {
  let testApp: TestApp | undefined;

  beforeAll(async () => {
    const fakeFlights = new FakeFlightBookingsService(FLIGHT_SEED);
    const fakeHotels = new FakeHotelBookingsService(HOTEL_SEED);

    testApp = await createTestApp({
      imports: [AnalyticsModule],
      override: (builder) =>
        builder
          .overrideProvider(FlightBookingsService)
          .useValue(fakeFlights)
          .overrideProvider(HotelBookingsService)
          .useValue(fakeHotels),
    });
  }, HOOK_TIMEOUT);

  afterAll(async () => {
    await testApp?.close();
  }, HOOK_TIMEOUT);

  beforeEach(async () => {
    await clearCollections(testApp!.connection);
  });

  async function adminCookie(): Promise<string> {
    const admin = await loginAs(testApp!.connection, UserRole.ADMIN);
    return admin.cookie;
  }

  it('registers Swagger metadata for GET /api/admin/analytics/providers with BON-01, admin tag, 401/403, and no writes', () => {
    const document = SwaggerModule.createDocument(
      testApp!.app,
      new DocumentBuilder()
        .setTitle('Man2o4ah API')
        .setVersion('0.0.1')
        .addCookieAuth('access_token')
        .build(),
    );

    const pathItem = document.paths['/api/admin/analytics/providers'];
    expect(pathItem?.get).toBeDefined();
    expect(pathItem?.get?.tags).toContain('admin');
    expect(pathItem?.get?.summary).toContain('BON-01');
    expect(pathItem?.get?.responses?.['401']).toBeDefined();
    expect(pathItem?.get?.responses?.['403']).toBeDefined();
    expect(pathItem?.post).toBeUndefined();
    expect(pathItem?.patch).toBeUndefined();
    expect(pathItem?.put).toBeUndefined();
    expect(pathItem?.delete).toBeUndefined();
  });

  describe('Auth & RBAC', () => {
    it('returns 401 for unauthenticated requests', async () => {
      const res = await testApp!
        .http()
        .get('/api/admin/analytics/providers')
        .query({ from: '2026-11-10', to: '2026-11-15' });

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        statusCode: 401,
        code: ErrorCode.NotAuthenticated,
      });
    });

    it.each([
      UserRole.USER,
      UserRole.AIRLINE_MODERATOR,
      UserRole.HOTEL_MODERATOR,
    ])('returns 403 FORBIDDEN_ROLE for %s', async (role) => {
      const actor = await loginAs(testApp!.connection, role, {
        providerId: new Types.ObjectId().toHexString(),
      });

      const res = await testApp!
        .http()
        .get('/api/admin/analytics/providers')
        .query({ from: '2026-11-10', to: '2026-11-15' })
        .set('Cookie', actor.cookie);

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        statusCode: 403,
        code: ErrorCode.ForbiddenRole,
      });
    });
  });

  describe('Response shape and validation', () => {
    it('returns 200 with exact response shape, summary, and no extra fields', async () => {
      const cookie = await adminCookie();

      const res = await testApp!
        .http()
        .get('/api/admin/analytics/providers')
        .query({ from: '2026-11-10', to: '2026-11-15' })
        .set('Cookie', cookie);

      expect(res.status).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual([
        'items',
        'limit',
        'page',
        'summary',
        'total',
        'totalPages',
      ]);
      expect(Object.keys(res.body.summary).sort()).toEqual(SUMMARY_KEYS);
      expect(res.body.summary).toEqual({
        from: '2026-11-10',
        to: '2026-11-15',
        currency: 'USD',
        bookings: 6,
        revenueMinor: 110000,
      });
      expect(res.body.items).toHaveLength(5);
      for (const item of res.body.items as Record<string, unknown>[]) {
        expect(Object.keys(item).sort()).toEqual(ITEM_KEYS);
      }
      expect(
        res.body.items.map((i: { providerId: string }) => i.providerId),
      ).toEqual([
        IDS.pTop,
        IDS.pMoreBookings,
        IDS.pTieLowId,
        IDS.pTieHighId,
        IDS.pCancelled,
      ]);
    });

    it.each([
      { label: 'missing from', query: { to: '2026-11-15' } },
      { label: 'missing to', query: { from: '2026-11-10' } },
      {
        label: 'malformed date',
        query: { from: '10-11-2026', to: '2026-11-15' },
      },
      {
        label: 'impossible calendar date',
        query: { from: '2026-02-30', to: '2026-03-01' },
      },
      {
        label: 'from after to',
        query: { from: '2026-11-16', to: '2026-11-15' },
      },
      {
        label: 'unknown type',
        query: { from: '2026-11-10', to: '2026-11-15', type: 'train' },
      },
      {
        label: 'page=0',
        query: { from: '2026-11-10', to: '2026-11-15', page: '0' },
      },
      {
        label: 'limit=0',
        query: { from: '2026-11-10', to: '2026-11-15', limit: '0' },
      },
      {
        label: 'limit above max',
        query: { from: '2026-11-10', to: '2026-11-15', limit: '51' },
      },
      {
        label: 'non-numeric page',
        query: { from: '2026-11-10', to: '2026-11-15', page: 'abc' },
      },
    ])('returns 400 VALIDATION_FAILED for $label', async ({ query }) => {
      const cookie = await adminCookie();

      const res = await testApp!
        .http()
        .get('/api/admin/analytics/providers')
        .query(query)
        .set('Cookie', cookie);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        code: ErrorCode.ValidationFailed,
      });
      expect(Array.isArray(res.body.details)).toBe(true);
      expect(res.body.details.length).toBeGreaterThan(0);
    });

    it('rejects write HTTP methods on /api/admin/analytics/providers', async () => {
      const cookie = await adminCookie();

      for (const method of ['post', 'patch', 'put', 'delete'] as const) {
        const res = await testApp!
          .http()
          [method]('/api/admin/analytics/providers')
          .set('Cookie', cookie);
        expect([404, 405]).toContain(res.status);
      }
    });
  });

  describe('Pagination boundaries and stable tie ordering', () => {
    it('walks all pages at limit=1, limit=2 and limit=50 with identical order and period-wide summary', async () => {
      const cookie = await adminCookie();

      const full = await testApp!
        .http()
        .get('/api/admin/analytics/providers')
        .query({ from: '2026-11-10', to: '2026-11-15', page: 1, limit: 50 })
        .set('Cookie', cookie);
      expect(full.status).toBe(200);
      const expectedIds = full.body.items.map(
        (i: { providerId: string }) => i.providerId,
      );
      expect(expectedIds).toEqual([
        IDS.pTop,
        IDS.pMoreBookings,
        IDS.pTieLowId,
        IDS.pTieHighId,
        IDS.pCancelled,
      ]);

      for (const limit of [1, 2]) {
        const totalPages = Math.ceil(5 / limit);
        const collected: string[] = [];
        for (let page = 1; page <= totalPages; page += 1) {
          const res = await testApp!
            .http()
            .get('/api/admin/analytics/providers')
            .query({ from: '2026-11-10', to: '2026-11-15', page, limit })
            .set('Cookie', cookie);
          expect(res.status).toBe(200);
          expect(res.body.summary).toEqual(full.body.summary);
          collected.push(
            ...res.body.items.map((i: { providerId: string }) => i.providerId),
          );
        }
        expect(collected).toEqual(expectedIds);
      }

      const pastEnd = await testApp!
        .http()
        .get('/api/admin/analytics/providers')
        .query({ from: '2026-11-10', to: '2026-11-15', page: 10, limit: 2 })
        .set('Cookie', cookie);
      expect(pastEnd.status).toBe(200);
      expect(pastEnd.body).toEqual({
        items: [],
        page: 10,
        limit: 2,
        total: 5,
        totalPages: 3,
        summary: full.body.summary,
      });
    });
  });
});
