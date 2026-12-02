import { getModelToken } from '@nestjs/mongoose';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Types, type Model } from 'mongoose';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { FakeHotelsService } from '../../../test/fakes/hotels.fake.js';
import { FakeItinerariesService } from '../../../test/fakes/itineraries.fake.js';
import { loginAs } from '../../../test/support/auth.js';
import { clearCollections } from '../../../test/support/clear-collections.js';
import { HOOK_TIMEOUT } from '../../../test/support/mongo-memory.js';
import { createTestApp } from '../../../test/support/test-app.js';
import type { TestApp } from '../../../test/support/test-app.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UserRole } from '../accounts/schemas/user.schema.js';
import { HotelsService } from '../hotels/hotels.service.js';
import { ItinerariesService } from '../itineraries/itineraries.service.js';
import { ItineraryVisibility } from '../itineraries/schemas/itinerary.schema.js';
import { FavouritesModule } from './favourites.module.js';
import { Favourite, FavouriteTargetType } from './schemas/favourite.schema.js';

const FAVOURITE_KEYS = [
  '_id',
  'available',
  'savedAt',
  'summary',
  'targetId',
  'targetType',
];
const HOTEL_SUMMARY_KEYS = ['cityId', 'countryCode', 'name'];
const ITINERARY_SUMMARY_KEYS = ['authorName', 'dayCount', 'title'];

describe('Favourites API (BON-02)', () => {
  let testApp: TestApp | undefined;
  let fakeHotels: FakeHotelsService;
  let fakeItineraries: FakeItinerariesService;
  let favouriteModel: Model<Favourite>;

  beforeAll(async () => {
    fakeHotels = new FakeHotelsService();
    fakeItineraries = new FakeItinerariesService();

    testApp = await createTestApp({
      imports: [FavouritesModule],
      override: (builder) =>
        builder
          .overrideProvider(HotelsService)
          .useValue(fakeHotels)
          .overrideProvider(ItinerariesService)
          .useValue(fakeItineraries),
    });
    favouriteModel = testApp.moduleRef.get<Model<Favourite>>(
      getModelToken(Favourite.name),
    );
  }, HOOK_TIMEOUT);

  afterAll(async () => {
    await testApp?.close();
  }, HOOK_TIMEOUT);

  beforeEach(async () => {
    await clearCollections(testApp!.connection);
    fakeHotels.data.hotels = [];
    vi.restoreAllMocks();
  });

  async function seedHotel(name = 'Nile View Hotel', isActive = true) {
    const hotel = await fakeHotels.create({
      name,
      address: '1 Corniche El Nil',
      cityId: 'cairo',
      description: 'Private hotel description',
      amenities: ['Pool'],
    });
    if (!isActive) {
      await fakeHotels.setActive(hotel.id, false);
    }
    return hotel;
  }

  async function seedItinerary(
    ownerId: string,
    options: {
      title?: string;
      public?: boolean;
      hidden?: boolean;
      deactivatedAuthor?: boolean;
    } = {},
  ) {
    const created = await fakeItineraries.create(
      {
        title: options.title ?? 'Cairo Weekend',
        countryCodes: ['EG'],
        startDate: '2026-12-10',
      },
      ownerId,
    );
    await fakeItineraries.addDay(
      created._id,
      { cityId: 'cairo', notes: 'Secret owner notes' },
      ownerId,
    );
    if (options.public !== false) {
      await fakeItineraries.update(
        created._id,
        { visibility: ItineraryVisibility.PUBLIC },
        ownerId,
      );
    }
    if (options.deactivatedAuthor) {
      await fakeItineraries.onUserDeactivated({ userId: ownerId });
    }
    return created;
  }

  it('registers Swagger metadata for /api/favourites with BON-02, favourites tag, 401 and 403', () => {
    const document = SwaggerModule.createDocument(
      testApp!.app,
      new DocumentBuilder()
        .setTitle('Man2o4ah API')
        .setVersion('0.0.1')
        .addCookieAuth('access_token')
        .build(),
    );

    const collection = document.paths['/api/favourites'];
    expect(collection?.post?.tags).toContain('favourites');
    expect(collection?.post?.summary?.startsWith('BON-02')).toBe(true);
    expect(collection?.post?.responses?.['401']).toBeDefined();
    expect(collection?.post?.responses?.['403']).toBeDefined();
    expect(collection?.get?.tags).toContain('favourites');
    expect(collection?.get?.summary?.startsWith('BON-02')).toBe(true);
    expect(collection?.get?.responses?.['401']).toBeDefined();
    expect(collection?.get?.responses?.['403']).toBeDefined();

    const item = document.paths['/api/favourites/{targetType}/{targetId}'];
    expect(item?.delete?.tags).toContain('favourites');
    expect(item?.delete?.summary?.startsWith('BON-02')).toBe(true);
    expect(item?.delete?.responses?.['401']).toBeDefined();
    expect(item?.delete?.responses?.['403']).toBeDefined();
  });

  describe('Auth & RBAC', () => {
    it('returns 401 for unauthenticated requests on all endpoints', async () => {
      const targetId = new Types.ObjectId().toHexString();
      expect((await testApp!.http().get('/api/favourites')).status).toBe(401);
      expect(
        (
          await testApp!
            .http()
            .post('/api/favourites')
            .send({ targetType: 'hotel', targetId })
        ).status,
      ).toBe(401);
      expect(
        (await testApp!.http().delete(`/api/favourites/hotel/${targetId}`))
          .status,
      ).toBe(401);
    });

    it.each([
      UserRole.ADMIN,
      UserRole.AIRLINE_MODERATOR,
      UserRole.HOTEL_MODERATOR,
    ])('returns 403 FORBIDDEN_ROLE for %s', async (role) => {
      const actor = await loginAs(testApp!.connection, role, {
        providerId: new Types.ObjectId().toHexString(),
      });
      const targetId = new Types.ObjectId().toHexString();

      for (const res of [
        await testApp!
          .http()
          .get('/api/favourites')
          .set('Cookie', actor.cookie),
        await testApp!
          .http()
          .post('/api/favourites')
          .set('Cookie', actor.cookie)
          .send({ targetType: 'hotel', targetId }),
        await testApp!
          .http()
          .delete(`/api/favourites/hotel/${targetId}`)
          .set('Cookie', actor.cookie),
      ]) {
        expect(res.status).toBe(403);
        expect(res.body.code).toBe(ErrorCode.ForbiddenRole);
      }
    });
  });

  describe('Saving favourites (POST /api/favourites)', () => {
    it('saves an active hotel (201) and a public itinerary (201) with exact shape, and is idempotent (200)', async () => {
      const user = await loginAs(testApp!.connection, UserRole.USER);
      const hotel = await seedHotel('Cairo Palace');
      const itinerary = await seedItinerary(
        new Types.ObjectId().toHexString(),
        {
          title: 'Nile Tour',
        },
      );

      const saveHotel1 = await testApp!
        .http()
        .post('/api/favourites')
        .set('Cookie', user.cookie)
        .send({ targetType: FavouriteTargetType.HOTEL, targetId: hotel.id });

      expect(saveHotel1.status).toBe(201);
      expect(Object.keys(saveHotel1.body).sort()).toEqual(FAVOURITE_KEYS);
      expect(Object.keys(saveHotel1.body.summary).sort()).toEqual(
        HOTEL_SUMMARY_KEYS,
      );
      expect(saveHotel1.body).toMatchObject({
        targetType: 'hotel',
        targetId: hotel.id,
        available: true,
        summary: {
          name: 'Cairo Palace',
          cityId: 'cairo',
          countryCode: 'EG',
        },
      });

      const saveHotel2 = await testApp!
        .http()
        .post('/api/favourites')
        .set('Cookie', user.cookie)
        .send({ targetType: FavouriteTargetType.HOTEL, targetId: hotel.id });

      expect(saveHotel2.status).toBe(200);
      expect(saveHotel2.body._id).toBe(saveHotel1.body._id);
      expect(saveHotel2.body.savedAt).toBe(saveHotel1.body.savedAt);

      const saveItin = await testApp!
        .http()
        .post('/api/favourites')
        .set('Cookie', user.cookie)
        .send({
          targetType: FavouriteTargetType.ITINERARY,
          targetId: itinerary._id,
        });

      expect(saveItin.status).toBe(201);
      expect(Object.keys(saveItin.body.summary).sort()).toEqual(
        ITINERARY_SUMMARY_KEYS,
      );
      expect(saveItin.body).toMatchObject({
        targetType: 'itinerary',
        targetId: itinerary._id,
        available: true,
        summary: {
          title: 'Nile Tour',
          authorName: null,
          dayCount: 1,
        },
      });

      expect(await favouriteModel.countDocuments()).toBe(2);
    });

    it('handles parallel saves of the same target idempotently with one stored document', async () => {
      const user = await loginAs(testApp!.connection, UserRole.USER);
      const hotel = await seedHotel('Concurrent Hotel');

      const settled = await Promise.allSettled(
        Array.from({ length: 6 }, () =>
          testApp!
            .http()
            .post('/api/favourites')
            .set('Cookie', user.cookie)
            .send({ targetType: 'hotel', targetId: hotel.id }),
        ),
      );

      expect(settled.every((r) => r.status === 'fulfilled')).toBe(true);
      const responses = settled.map(
        (r) =>
          (
            r as PromiseFulfilledResult<{
              status: number;
              body: { _id: string };
            }>
          ).value,
      );
      for (const res of responses) {
        expect([200, 201]).toContain(res.status);
      }
      expect(new Set(responses.map((r) => r.body._id)).size).toBe(1);
      expect(await favouriteModel.countDocuments()).toBe(1);
    });

    it('returns 404 NOT_FOUND for private, hidden, deactivated-author, unknown, and inactive targets', async () => {
      const user = await loginAs(testApp!.connection, UserRole.USER);
      const inactiveHotel = await seedHotel('Inactive Hotel', false);
      const privateItin = await seedItinerary(user.id, { public: false });
      const hiddenId = 'e'.repeat(24);
      fakeItineraries.itineraries.push({
        id: hiddenId,
        ownerId: new Types.ObjectId().toHexString(),
        title: 'Hidden Trip',
        countryCodes: ['EG'],
        startDate: new Date('2026-12-10'),
        dayCount: 1,
        cityIds: ['cairo'],
        updatedAt: new Date(),
        isHidden: true,
      });
      const deactivatedItin = await seedItinerary(
        new Types.ObjectId().toHexString(),
        { public: true, deactivatedAuthor: true },
      );

      for (const body of [
        { targetType: 'hotel', targetId: inactiveHotel.id },
        { targetType: 'hotel', targetId: new Types.ObjectId().toHexString() },
        { targetType: 'itinerary', targetId: privateItin._id },
        { targetType: 'itinerary', targetId: hiddenId },
        { targetType: 'itinerary', targetId: deactivatedItin._id },
        {
          targetType: 'itinerary',
          targetId: new Types.ObjectId().toHexString(),
        },
      ]) {
        const res = await testApp!
          .http()
          .post('/api/favourites')
          .set('Cookie', user.cookie)
          .send(body);
        expect(res.status).toBe(404);
        expect(res.body.code).toBe(ErrorCode.NotFound);
      }
    });

    it('returns 400 VALIDATION_FAILED for malformed targetId or invalid targetType', async () => {
      const user = await loginAs(testApp!.connection, UserRole.USER);
      const validId = new Types.ObjectId().toHexString();

      for (const body of [
        { targetType: 'hotel', targetId: 'not-an-id' },
        { targetType: 'airline', targetId: validId },
      ]) {
        const res = await testApp!
          .http()
          .post('/api/favourites')
          .set('Cookie', user.cookie)
          .send(body);
        expect(res.status).toBe(400);
        expect(res.body.code).toBe(ErrorCode.ValidationFailed);
      }
    });
  });

  describe('Listing favourites (GET /api/favourites)', () => {
    it('returns an empty list cleanly', async () => {
      const user = await loginAs(testApp!.connection, UserRole.USER);
      const res = await testApp!
        .http()
        .get('/api/favourites')
        .set('Cookie', user.cookie);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        items: [],
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
      });
    });

    it('isolates favourites per user, orders newest-first with _id tie-break, filters by type, and batches lookups', async () => {
      const user1 = await loginAs(testApp!.connection, UserRole.USER);
      const user2 = await loginAs(testApp!.connection, UserRole.USER);
      const hotel = await seedHotel('Alpha Hotel');
      const ownerId = new Types.ObjectId().toHexString();
      const itin = await seedItinerary(ownerId, { title: 'Beta Trip' });

      const tiedTime = new Date('2026-12-01T12:00:00.000Z');
      const id1 = new Types.ObjectId('674000000000000000000001');
      const id2 = new Types.ObjectId('674000000000000000000002');
      await favouriteModel.collection.insertMany([
        {
          _id: id1,
          userId: new Types.ObjectId(user1.id),
          targetType: 'hotel',
          targetId: new Types.ObjectId(hotel.id),
          createdAt: tiedTime,
        },
        {
          _id: id2,
          userId: new Types.ObjectId(user1.id),
          targetType: 'itinerary',
          targetId: new Types.ObjectId(itin._id),
          createdAt: tiedTime,
        },
      ]);

      const hotelSpy = vi.spyOn(fakeHotels, 'getPublicViewsByIds');
      const itinSpy = vi.spyOn(fakeItineraries, 'getPublicViewsByIds');

      const res1 = await testApp!
        .http()
        .get('/api/favourites')
        .set('Cookie', user1.cookie);
      expect(res1.status).toBe(200);
      expect(res1.body.items.map((i: { _id: string }) => i._id)).toEqual([
        id2.toHexString(),
        id1.toHexString(),
      ]);
      expect(hotelSpy).toHaveBeenCalledTimes(1);
      expect(itinSpy).toHaveBeenCalledTimes(1);

      hotelSpy.mockClear();
      itinSpy.mockClear();

      const onlyHotels = await testApp!
        .http()
        .get('/api/favourites')
        .query({ type: 'hotel' })
        .set('Cookie', user1.cookie);
      expect(onlyHotels.status).toBe(200);
      expect(onlyHotels.body.total).toBe(1);
      expect(onlyHotels.body.items[0].targetId).toBe(hotel.id);
      expect(hotelSpy).toHaveBeenCalledTimes(1);
      expect(itinSpy).not.toHaveBeenCalled();

      // User 2 sees none of user 1's favourites
      const res2 = await testApp!
        .http()
        .get('/api/favourites')
        .set('Cookie', user2.cookie);
      expect(res2.status).toBe(200);
      expect(res2.body.items).toEqual([]);
      expect(res2.body.total).toBe(0);
    });

    it('marks targets that became unavailable with available: false and summary: null', async () => {
      const user = await loginAs(testApp!.connection, UserRole.USER);
      const hotel = await seedHotel('Deactivating Hotel');
      const ownerId = new Types.ObjectId().toHexString();
      const itin = await seedItinerary(ownerId, { title: 'Hiding Trip' });

      await testApp!
        .http()
        .post('/api/favourites')
        .set('Cookie', user.cookie)
        .send({ targetType: 'hotel', targetId: hotel.id })
        .expect(201);
      await testApp!
        .http()
        .post('/api/favourites')
        .set('Cookie', user.cookie)
        .send({ targetType: 'itinerary', targetId: itin._id })
        .expect(201);

      await fakeHotels.setActive(hotel.id, false);
      await fakeItineraries.update(
        itin._id,
        { visibility: ItineraryVisibility.PRIVATE },
        ownerId,
      );

      const res = await testApp!
        .http()
        .get('/api/favourites')
        .set('Cookie', user.cookie);
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(2);
      for (const item of res.body.items as Record<string, unknown>[]) {
        expect(Object.keys(item).sort()).toEqual(FAVOURITE_KEYS);
        expect(item.available).toBe(false);
        expect(item.summary).toBeNull();
      }
    });

    it('paginates cleanly across first, last, past-end, limit=1, and limit=50', async () => {
      const user = await loginAs(testApp!.connection, UserRole.USER);
      const hotelIds: string[] = [];
      for (let i = 0; i < 4; i += 1) {
        const h = await seedHotel(`Hotel ${i}`);
        hotelIds.push(h.id);
        await testApp!
          .http()
          .post('/api/favourites')
          .set('Cookie', user.cookie)
          .send({ targetType: 'hotel', targetId: h.id })
          .expect(201);
      }

      const full = await testApp!
        .http()
        .get('/api/favourites')
        .query({ page: 1, limit: 50 })
        .set('Cookie', user.cookie);
      expect(full.status).toBe(200);
      const expectedIds = full.body.items.map((i: { _id: string }) => i._id);
      expect(expectedIds).toHaveLength(4);

      const walked: string[] = [];
      for (let page = 1; page <= 4; page += 1) {
        const res = await testApp!
          .http()
          .get('/api/favourites')
          .query({ page, limit: 1 })
          .set('Cookie', user.cookie);
        expect(res.status).toBe(200);
        walked.push(...res.body.items.map((i: { _id: string }) => i._id));
      }
      expect(walked).toEqual(expectedIds);

      const pastEnd = await testApp!
        .http()
        .get('/api/favourites')
        .query({ page: 5, limit: 2 })
        .set('Cookie', user.cookie);
      expect(pastEnd.status).toBe(200);
      expect(pastEnd.body).toEqual({
        items: [],
        page: 5,
        limit: 2,
        total: 4,
        totalPages: 2,
      });
    });
  });

  describe('Removing favourites (DELETE /api/favourites/:targetType/:targetId)', () => {
    it('deletes own favourite (204), returns 404 on repeat or other user, and allows saving again (201)', async () => {
      const user1 = await loginAs(testApp!.connection, UserRole.USER);
      const user2 = await loginAs(testApp!.connection, UserRole.USER);
      const hotel = await seedHotel('Removable Hotel');

      await testApp!
        .http()
        .post('/api/favourites')
        .set('Cookie', user1.cookie)
        .send({ targetType: 'hotel', targetId: hotel.id })
        .expect(201);

      // Other user cannot remove user1's favourite
      const otherDel = await testApp!
        .http()
        .delete(`/api/favourites/hotel/${hotel.id}`)
        .set('Cookie', user2.cookie);
      expect(otherDel.status).toBe(404);
      expect(otherDel.body.code).toBe(ErrorCode.NotFound);

      // Owner removes it -> 204
      const del1 = await testApp!
        .http()
        .delete(`/api/favourites/hotel/${hotel.id}`)
        .set('Cookie', user1.cookie);
      expect(del1.status).toBe(204);

      // Removing again -> 404
      const del2 = await testApp!
        .http()
        .delete(`/api/favourites/hotel/${hotel.id}`)
        .set('Cookie', user1.cookie);
      expect(del2.status).toBe(404);
      expect(del2.body.code).toBe(ErrorCode.NotFound);

      // Saving again after removing -> 201
      const reSave = await testApp!
        .http()
        .post('/api/favourites')
        .set('Cookie', user1.cookie)
        .send({ targetType: 'hotel', targetId: hotel.id });
      expect(reSave.status).toBe(201);
    });
  });
});
