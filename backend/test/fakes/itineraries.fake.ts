import { isDeepStrictEqual } from 'node:util';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { buildConverter } from '../../src/modules/fx/fx-conversion.js';
import type { Converter } from '../../src/modules/fx/fx.types.js';
import { validateBudgetEntry } from '../../src/modules/itineraries/budget-entries.js';
import { buildBudgetSummary } from '../../src/modules/itineraries/budget-summary.js';
import { AddActivityDto } from '../../src/modules/itineraries/dto/add-activity.dto.js';
import type { CreateBudgetEntryDto } from '../../src/modules/itineraries/dto/create-budget-entry.dto.js';
import type { CreateTransportCostDto } from '../../src/modules/itineraries/dto/create-transport-cost.dto.js';
import { UpdateActivityDto } from '../../src/modules/itineraries/dto/update-activity.dto.js';
import type { UpdateBudgetEntryDto } from '../../src/modules/itineraries/dto/update-budget-entry.dto.js';
import type { UpdateTransportCostDto } from '../../src/modules/itineraries/dto/update-transport-cost.dto.js';
import { validateActivityInput } from '../../src/modules/itineraries/activity-input.js';
import { MAX_IMAGES_PER_ITEM } from '../../src/modules/storage/image-rules.js';
import type { UploadedImage } from '../../src/modules/storage/image-rules.js';
import { validateTransportCost } from '../../src/modules/itineraries/transport-costs.js';
import { FakeReferenceDataService } from './reference-data.fake.js';
import { FakeStorageService } from './storage.fake.js';
import { toDateOnly } from '../../src/common/dates/date-only.js';
import { toPage } from '../../src/common/pagination/paginated.js';
import type { Paginated } from '../../src/common/pagination/paginated.js';
import { PaginationQueryDto } from '../../src/common/pagination/pagination-query.dto.js';
import { ErrorCode } from '../../src/common/errors/error-codes.js';
import { getPlatformCurrency } from '../../src/common/money/platform-currency.js';
import type { PayloadOf } from '../../src/common/events/event-payloads.js';
import { Events } from '../../src/common/events/events.js';
import {
  cityGroups,
  dayDate,
  dayNumber,
  orderDaysById,
  withoutTransportCostsOf,
} from '../../src/modules/itineraries/days.js';
import {
  MAX_DAYS,
  MAX_NOTES_LENGTH,
} from '../../src/modules/itineraries/schemas/itinerary.schema.js';
import type { CreateDayDto } from '../../src/modules/itineraries/dto/create-day.dto.js';
import type { CreateItineraryDto } from '../../src/modules/itineraries/dto/create-itinerary.dto.js';
import type { ReorderDaysDto } from '../../src/modules/itineraries/dto/reorder-days.dto.js';
import type { UpdateDayDto } from '../../src/modules/itineraries/dto/update-day.dto.js';
import type { UpdateItineraryDto } from '../../src/modules/itineraries/dto/update-itinerary.dto.js';
import type { ItineraryFlightsQueryDto } from '../../src/modules/itineraries/dto/itinerary-flights-query.dto.js';
import type {
  FlightSearchItem,
  RoundTripSearchResult,
} from '../../src/modules/flights/flights.types.js';
import type { ItineraryHotelsQueryDto } from '../../src/modules/itineraries/dto/itinerary-hotels-query.dto.js';
import type { ItinerariesService } from '../../src/modules/itineraries/itineraries.service.js';
import type {
  BudgetEntryView,
  BudgetSummaryInput,
  BudgetSummaryView,
  ActivityView,
  ItineraryDayView,
  ItineraryDetailView,
  ItinerarySummary,
  PublicItineraryCardSummary,
  PublicItineraryDetailView,
  PublicItineraryQuery,
  PublicItinerarySummary,
  TransportCostView,
} from '../../src/modules/itineraries/itineraries.types.js';
import type { HotelSearchResult } from '../../src/modules/hotels/hotels.types.js';
import { ItineraryVisibility } from '../../src/modules/itineraries/schemas/itinerary.schema.js';
import type { PublicApi } from './public-api.js';

function validateNotes(notes: string): string {
  if (typeof notes !== 'string') {
    throw new BadRequestException({
      code: ErrorCode.ValidationFailed,
      message: 'Validation failed',
      details: [
        {
          field: 'notes',
          message: 'notes must be a string',
        },
      ],
    });
  }
  if (Array.from(notes).length > MAX_NOTES_LENGTH) {
    throw new BadRequestException({
      code: ErrorCode.ValidationFailed,
      message: 'Validation failed',
      details: [
        {
          field: 'notes',
          message: `notes must have at most ${MAX_NOTES_LENGTH} characters`,
        },
      ],
    });
  }
  return notes;
}

/**
 * A seeded public itinerary. `visibility`, `isHidden` and `authorDeactivated`
 * default to the real service's visible state (`public`, not hidden, author
 * active), so existing fixtures keep working while ITN-20 tests can seed a
 * private, moderated or deactivated-author item and expect it to be left out.
 */
export type FakePublicItinerarySeed = PublicItinerarySummary & {
  visibility?: ItineraryVisibility;
  isHidden?: boolean;
  authorDeactivated?: boolean;
};

/**
 * A working `ItinerariesService` for other modules' tests: seeded public
 * itineraries, kept in memory. `listPublicByAuthor` keeps the contract's
 * owner, visibility, hidden, deactivated-author filters, newest-`updatedAt`
 * order and pagination, and also lists the owner-only itineraries a test
 * created and made public.
 *
 * The owner-only methods (ITN-01) store their itineraries in memory too, so the
 * fake keeps the contract's owner scoping and 404: a test that drives one of
 * them through another module sees the same shapes and errors as the real
 * service. Validation is the real service's job, not the fake's, except where
 * the contract's error shape is what the test checks (ITN-20 visibility).
 */
export class FakeItinerariesService implements PublicApi<ItinerariesService> {
  readonly itineraries: FakePublicItinerarySeed[];

  private readonly owned = new Map<string, ItineraryDetailView>();
  private nextId = 1;

  private readonly referenceData: FakeReferenceDataService;

  /** The storage fake used by the image methods (ITN-12/GEN-08). */
  readonly storage: FakeStorageService;

  constructor(
    itineraries: FakePublicItinerarySeed[] = [],
    referenceData: FakeReferenceDataService = new FakeReferenceDataService(),
    storage: FakeStorageService = new FakeStorageService(),
    private readonly converter: Converter = buildConverter({
      rateDate: '2026-11-01',
      rates: { USD: 1, EGP: 50, EUR: 5, JPY: 100 },
      minorUnits: { USD: 2, EGP: 2, EUR: 2, JPY: 0 },
    }),
    private readonly preferredCurrency: string = 'USD',
  ) {
    // A deep copy, so a test that changes its fixtures can't affect another test.
    this.itineraries = structuredClone(itineraries);
    this.referenceData = referenceData;
    this.storage = storage;
  }

  getFlightsForItinerary(
    _itineraryId: string,
    _query: ItineraryFlightsQueryDto,
    _userId: string,
  ): Promise<Paginated<FlightSearchItem> | RoundTripSearchResult> {
    throw new NotImplementedException(
      'getFlightsForItinerary: implemented in ITN-26',
    );
  }

  getHotelsForCityGroup(
    _itineraryId: string,
    _query: ItineraryHotelsQueryDto,
    _userId: string,
  ): Promise<Paginated<HotelSearchResult>> {
    throw new NotImplementedException(
      'getHotelsForCityGroup: implemented in ITN-25',
    );
  }

  /** ITN-20: the shared public search, matching the real service's filters. */
  async searchPublic(
    query: PublicItineraryQuery = {},
  ): Promise<Paginated<PublicItinerarySummary>> {
    return this.findPublic(undefined, query);
  }

  /**
   * ITN-21: the read-only public page, over the itineraries created through the
   * owner methods (seeded summaries have no days). Same visibility filter and
   * 404 as the real service; the author name is `null` (no accounts here) and
   * the budget is in the platform currency.
   */
  async getPublicById(itineraryId: string): Promise<PublicItineraryDetailView> {
    const source = this.visibleOwned(itineraryId);
    const detail = this.toDetail(source);
    return {
      _id: detail._id,
      ownerId: detail.ownerId,
      authorName: null,
      title: detail.title,
      countryCodes: detail.countryCodes,
      startDate: detail.startDate,
      dayCount: detail.dayCount,
      cityIds: [...new Set(detail.days.map((day) => day.cityId))].sort(),
      updatedAt: detail.updatedAt,
      days: detail.days.map((day) => ({
        ...day,
        ...(day.bookings?.length
          ? {
              bookings: day.bookings.map((booking) => ({
                _id: booking._id,
                bookingType: booking.bookingType,
                amountMinor: booking.amountMinor,
                currency: booking.currency,
              })),
            }
          : {}),
      })),
      cityGroups: detail.cityGroups,
      transportCosts: detail.transportCosts,
      ...(detail.clonedFrom ? { clonedFrom: detail.clonedFrom } : {}),
      budget: buildBudgetSummary(
        this.toBudgetInput(detail),
        this.converter,
        getPlatformCurrency(),
      ),
    };
  }

  async getPublicViewsByIds(
    itineraryIds: readonly string[],
  ): Promise<Map<string, PublicItineraryCardSummary>> {
    const wanted = new Set(itineraryIds);
    const result = new Map<string, PublicItineraryCardSummary>();
    if (wanted.size === 0) return result;

    for (const source of this.owned.values()) {
      if (
        wanted.has(source._id) &&
        source.visibility === ItineraryVisibility.PUBLIC &&
        !source.isHidden &&
        !source.authorDeactivated
      ) {
        result.set(source._id, {
          id: source._id,
          title: source.title,
          authorName: null,
          dayCount: source.dayCount,
        });
      }
    }
    for (const seeded of this.itineraries) {
      if (
        wanted.has(seeded.id) &&
        !result.has(seeded.id) &&
        (seeded.visibility ?? ItineraryVisibility.PUBLIC) ===
          ItineraryVisibility.PUBLIC &&
        !seeded.isHidden &&
        !seeded.authorDeactivated
      ) {
        result.set(seeded.id, {
          id: seeded.id,
          title: seeded.title,
          authorName: null,
          dayCount: seeded.dayCount,
        });
      }
    }
    return result;
  }

  /** An owner-created itinerary that is public, not hidden, author active. */
  private visibleOwned(itineraryId: string): ItineraryDetailView {
    const source = this.owned.get(itineraryId);
    if (
      !source ||
      source.visibility !== ItineraryVisibility.PUBLIC ||
      source.isHidden ||
      source.authorDeactivated
    ) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Itinerary not found',
      });
    }
    return source;
  }

  async clone(sourceId: string, userId: string): Promise<ItineraryDetailView> {
    const source = this.visibleOwned(sourceId);

    const now = new Date();
    const dayIdMap = new Map<string, string>();
    const clonedDays = source.days.map((day) => {
      const newDayId = (this.nextId++).toString(16).padStart(24, '0');
      dayIdMap.set(day._id, newDayId);
      return {
        ...structuredClone(day),
        _id: newDayId,
        activities: day.activities.map((activity) => ({
          ...structuredClone(activity),
          _id: (this.nextId++).toString(16).padStart(24, '0'),
          images: activity.images.map((image) => ({
            ...structuredClone(image),
            _id: (this.nextId++).toString(16).padStart(24, '0'),
          })),
        })),
        budgetEntries: day.budgetEntries.map((entry) => ({
          ...structuredClone(entry),
          _id: (this.nextId++).toString(16).padStart(24, '0'),
        })),
        ...(day.bookings?.length
          ? {
              bookings: day.bookings.map((booking) => ({
                _id: (this.nextId++).toString(16).padStart(24, '0'),
                bookingType: booking.bookingType,
                amountMinor: booking.amountMinor,
                currency: booking.currency,
              })),
            }
          : {}),
      };
    });

    const cloned: ItineraryDetailView = {
      ...structuredClone(source),
      _id: (this.nextId++).toString(16).padStart(24, '0'),
      ownerId: userId,
      visibility: ItineraryVisibility.PRIVATE,
      isHidden: false,
      authorDeactivated: false,
      clonedFrom: { itineraryId: source._id, authorId: source.ownerId },
      createdAt: now,
      updatedAt: now,
      days: clonedDays,
      transportCosts: source.transportCosts.map((cost) => ({
        ...structuredClone(cost),
        _id: (this.nextId++).toString(16).padStart(24, '0'),
        dayId: dayIdMap.get(cost.dayId) ?? cost.dayId,
      })),
      dayCount: clonedDays.length,
    };

    this.owned.set(cloned._id, cloned);
    return this.toDetail(cloned);
  }

  async listPublicByAuthor(
    ownerId: string,
    query: PublicItineraryQuery = {},
  ): Promise<Paginated<PublicItinerarySummary>> {
    return this.findPublic(ownerId, query);
  }

  private async findPublic(
    ownerId: string | undefined,
    query: PublicItineraryQuery,
  ): Promise<Paginated<PublicItinerarySummary>> {
    const { page, limit } = this.parsePublicQuery(query);
    const isVisible = (itinerary: {
      visibility: ItineraryVisibility;
      isHidden?: boolean;
      authorDeactivated?: boolean;
    }): boolean =>
      itinerary.visibility === ItineraryVisibility.PUBLIC &&
      !itinerary.isHidden &&
      !itinerary.authorDeactivated;
    const seeded = this.itineraries
      .filter(
        (itinerary) =>
          (ownerId === undefined || itinerary.ownerId === ownerId) &&
          isVisible({
            ...itinerary,
            visibility: itinerary.visibility ?? ItineraryVisibility.PUBLIC,
          }),
      )
      .map((itinerary) => this.withoutSeedFlags(itinerary));
    // Itineraries created through the owner methods become visible here once
    // the owner makes them public, exactly like the real service's collection.
    const owned = [...this.owned.values()]
      .filter(
        (itinerary) =>
          (ownerId === undefined || itinerary.ownerId === ownerId) &&
          isVisible(itinerary),
      )
      .map((itinerary) => this.toPublicSummary(itinerary));
    const matching = [...seeded, ...owned].sort(
      (a, b) =>
        b.updatedAt.getTime() - a.updatedAt.getTime() ||
        b.id.localeCompare(a.id),
    );
    const items = matching.slice((page - 1) * limit, page * limit);
    return toPage(structuredClone(items), matching.length, page, limit);
  }

  /** ACC-12: mirrors the real service's deactivation handler (idempotent). */
  async onUserDeactivated(
    payload: PayloadOf<typeof Events.UserDeactivated>,
  ): Promise<void> {
    await this.setAuthorDeactivated(payload.userId, true);
  }

  /** ACC-12: mirrors the real service's reactivation handler (idempotent). */
  async onUserReactivated(
    payload: PayloadOf<typeof Events.UserReactivated>,
  ): Promise<void> {
    await this.setAuthorDeactivated(payload.userId, false);
  }

  private async setAuthorDeactivated(
    userId: string,
    authorDeactivated: boolean,
  ): Promise<void> {
    // The real service ignores malformed IDs, so the fake does too.
    if (typeof userId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(userId)) return;
    for (const itinerary of this.itineraries) {
      if (itinerary.ownerId === userId) {
        itinerary.authorDeactivated = authorDeactivated;
      }
    }
    for (const itinerary of this.owned.values()) {
      if (itinerary.ownerId === userId) {
        itinerary.authorDeactivated = authorDeactivated;
      }
    }
  }

  async create(
    dto: CreateItineraryDto,
    userId: string,
  ): Promise<ItineraryDetailView> {
    const now = new Date();
    const itinerary: ItineraryDetailView = {
      _id: (this.nextId++).toString(16).padStart(24, '0'),
      ownerId: userId,
      title: dto.title.trim(),
      countryCodes: [...dto.countryCodes],
      startDate: dto.startDate,
      dayCount: 0,
      visibility: ItineraryVisibility.PRIVATE,
      createdAt: now,
      updatedAt: now,
      days: [],
      cityGroups: [],
      transportCosts: [],
      isHidden: false,
      authorDeactivated: false,
    };
    this.owned.set(itinerary._id, itinerary);
    return this.toDetail(itinerary);
  }

  async listMine(
    userId: string,
    query: PaginationQueryDto = new PaginationQueryDto(),
  ): Promise<Paginated<ItinerarySummary>> {
    const { page, limit } = query;
    const matching = [...this.owned.values()]
      .filter((itinerary) => itinerary.ownerId === userId)
      .sort(
        (a, b) =>
          b.updatedAt.getTime() - a.updatedAt.getTime() ||
          b._id.localeCompare(a._id),
      );
    const items = matching
      .slice((page - 1) * limit, page * limit)
      .map((itinerary) => this.toSummary(itinerary));
    return toPage(items, matching.length, page, limit);
  }

  async getById(
    itineraryId: string,
    userId: string,
  ): Promise<ItineraryDetailView> {
    return this.toDetail(this.findOwned(itineraryId, userId));
  }

  async update(
    itineraryId: string,
    dto: UpdateItineraryDto,
    userId: string,
  ): Promise<ItineraryDetailView> {
    const itinerary = this.findOwned(itineraryId, userId);
    const visibility =
      dto.visibility === undefined
        ? undefined
        : this.parseVisibility(dto.visibility);
    let changed = false;
    if (dto.title !== undefined) {
      itinerary.title = dto.title.trim();
      changed = true;
    }
    if (dto.countryCodes !== undefined) {
      itinerary.countryCodes = [...dto.countryCodes];
      changed = true;
    }
    if (dto.startDate !== undefined) {
      itinerary.startDate = dto.startDate;
      changed = true;
    }
    if (visibility !== undefined) {
      itinerary.visibility = visibility;
      changed = true;
    }
    // The real service returns the itinerary untouched when nothing changed.
    if (changed) itinerary.updatedAt = new Date();
    return this.toDetail(itinerary);
  }

  async delete(itineraryId: string, userId: string): Promise<void> {
    const itinerary = this.findOwned(itineraryId, userId);
    const days = structuredClone(itinerary.days);
    await this.deleteImageFiles(this.imageKeysOf(days));
    const current = this.findOwned(itineraryId, userId);
    if (!isDeepStrictEqual(current.days, days)) {
      throw this.imageCleanupConflict();
    }
    this.owned.delete(itineraryId);
  }

  async addDay(
    itineraryId: string,
    dto: CreateDayDto,
    userId: string,
  ): Promise<ItineraryDayView> {
    const itinerary = this.findOwned(itineraryId, userId);
    // City existence/reference validation (GEN-12 / ITN-05)
    if (typeof dto.cityId !== 'string') {
      throw this.invalidField('cityId', 'cityId must be a string');
    }
    const cityId = dto.cityId.trim();
    if (cityId.length === 0) {
      throw this.invalidField('cityId', 'cityId must not be blank');
    }
    const knownCities = await this.referenceData.getCities([cityId]);
    if (!knownCities.has(cityId)) {
      throw this.invalidField('cityId', `Unknown city: ${cityId}`);
    }
    const notes =
      dto.notes !== undefined ? validateNotes(dto.notes) : undefined;
    // 60-day cap (ITN-05), after the city and notes checks like the real service.
    if (itinerary.days.length >= MAX_DAYS) {
      throw this.invalidField(
        'days',
        `an itinerary has at most ${MAX_DAYS} days`,
      );
    }
    const index = itinerary.days.length;
    const day: ItineraryDayView = {
      _id: (this.nextId++).toString(16).padStart(24, '0'),
      dayNumber: dayNumber(index),
      date: dayDate(toDateOnly(itinerary.startDate), index),
      cityId,
      ...(notes !== undefined ? { notes } : {}),
      activities: [],
      budgetEntries: [],
    };
    itinerary.days.push(day);
    itinerary.dayCount = itinerary.days.length;
    itinerary.updatedAt = new Date();
    return structuredClone(day);
  }

  async updateDay(
    itineraryId: string,
    dayId: string,
    dto: UpdateDayDto,
    userId: string,
  ): Promise<ItineraryDayView> {
    const itinerary = this.findOwned(itineraryId, userId);
    const index = itinerary.days.findIndex((day) => day._id === dayId);
    if (index === -1) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Itinerary not found',
      });
    }

    const day = itinerary.days[index];
    // An empty body returns the day untouched (like the real service).
    if (dto.cityId === undefined && dto.notes === undefined) {
      return structuredClone(this.toDetail(itinerary).days[index]);
    }
    // City existence/reference validation (GEN-12 / ITN-05)
    let nextCityId: string | undefined;
    if (dto.cityId !== undefined) {
      if (typeof dto.cityId !== 'string') {
        throw this.invalidField('cityId', 'cityId must be a string');
      }
      const cityId = dto.cityId.trim();
      if (cityId.length === 0) {
        throw this.invalidField('cityId', 'cityId must not be blank');
      }
      const knownCities = await this.referenceData.getCities([cityId]);
      if (!knownCities.has(cityId)) {
        throw this.invalidField('cityId', `Unknown city: ${cityId}`);
      }
      nextCityId = cityId;
    }
    // Validate notes before mutating, so a failure leaves the day unchanged.
    const notes =
      dto.notes !== undefined ? validateNotes(dto.notes) : undefined;
    if (nextCityId !== undefined) day.cityId = nextCityId;
    if (dto.notes !== undefined) day.notes = notes;
    itinerary.updatedAt = new Date();
    return structuredClone(this.toDetail(itinerary).days[index]);
  }

  /** ITN-10: adds an owned activity with the real service's validation and errors. */
  async addActivity(
    itineraryId: string,
    dayId: string,
    dto: AddActivityDto,
    userId: string,
  ): Promise<ItineraryDayView> {
    const targetItineraryId = this.activityResourceId(
      itineraryId,
      'itineraryId',
    );
    const targetDayId = this.activityResourceId(dayId, 'dayId');
    const input = await validateActivityInput(
      AddActivityDto,
      dto,
      this.referenceData,
    );
    const itinerary = this.findOwned(targetItineraryId, userId);
    const index = itinerary.days.findIndex((day) => day._id === targetDayId);
    if (index === -1)
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Itinerary day not found',
      });
    const day = itinerary.days[index];
    day.activities.push({
      _id: (this.nextId++).toString(16).padStart(24, '0'),
      name: input.name,
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.time !== undefined ? { time: input.time } : {}),
      ...(input.cost !== undefined ? { cost: { ...input.cost } } : {}),
      images: [],
    });
    itinerary.updatedAt = new Date();
    return structuredClone(this.toDetail(itinerary).days[index]);
  }

  async updateActivity(
    activityId: string,
    dto: UpdateActivityDto,
    userId: string,
  ): Promise<ActivityView> {
    const id = this.activityResourceId(activityId, 'activityId');
    const input = await validateActivityInput(
      UpdateActivityDto,
      dto,
      this.referenceData,
    );
    const { itinerary, activity } = this.findActivity(id, userId);
    const changes = {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.time !== undefined ? { time: input.time } : {}),
      ...(input.cost !== undefined ? { cost: { ...input.cost } } : {}),
    };
    if (Object.keys(changes).length > 0) {
      Object.assign(activity, changes);
      itinerary.updatedAt = new Date();
    }
    return structuredClone(activity);
  }

  async deleteActivity(activityId: string, userId: string): Promise<void> {
    const id = this.activityResourceId(activityId, 'activityId');
    const { itinerary } = this.findActivity(id, userId);
    for (const day of itinerary.days) {
      day.activities = day.activities.filter((activity) => activity._id !== id);
    }
    itinerary.updatedAt = new Date();
  }

  private activityResourceId(value: string, field: string): string {
    if (typeof value !== 'string' || !/^[0-9a-fA-F]{24}$/.test(value)) {
      throw this.invalidField(field, 'must be a valid ObjectId');
    }
    return value.toLowerCase();
  }

  private findActivity(
    activityId: string,
    userId: string,
  ): {
    itinerary: ItineraryDetailView;
    activity: ActivityView;
  } {
    for (const itinerary of this.owned.values()) {
      if (itinerary.ownerId !== userId) continue;
      const activity = itinerary.days
        .flatMap((day) => day.activities)
        .find((activity) => activity._id === activityId);
      if (activity) return { itinerary, activity };
    }
    throw new NotFoundException({
      code: ErrorCode.NotFound,
      message: 'Itinerary activity not found',
    });
  }

  /** ITN-12/GEN-08: attaches one image to the owner's activity. */
  async addActivityImage(
    activityId: string,
    file: UploadedImage | undefined,
    userId: string,
  ): Promise<ItineraryDayView> {
    if (!file)
      throw this.invalidField('file', 'must contain a JPG or PNG image');
    const found = this.findImageActivity(activityId, userId);
    const images =
      found.itinerary.days[found.dayIndex].activities[found.activityIndex]
        .images;
    if (images.length >= MAX_IMAGES_PER_ITEM) {
      throw this.imageLimitExceeded();
    }
    const stored = await this.storage.save(file);
    try {
      const current = this.findImageActivity(activityId, userId);
      const activity =
        current.itinerary.days[current.dayIndex].activities[
          current.activityIndex
        ];
      if (activity.images.length >= MAX_IMAGES_PER_ITEM) {
        throw this.imageLimitExceeded();
      }
      activity.images.push({
        _id: stored._id.toHexString(),
        key: stored.key,
        url: this.storage.urlOf(stored.key),
      });
      current.itinerary.updatedAt = new Date();
      return structuredClone(
        this.toDetail(current.itinerary).days[current.dayIndex],
      );
    } catch (error) {
      await this.storage.delete(stored.key);
      throw error;
    }
  }

  /** ITN-12/GEN-08: removes one image from the owner's activity. */
  async removeActivityImage(
    activityId: string,
    imageId: string,
    userId: string,
  ): Promise<void> {
    const found = this.findImageActivity(activityId, userId);
    const images =
      found.itinerary.days[found.dayIndex].activities[found.activityIndex]
        .images;
    const index = images.findIndex((image) => image._id === imageId);
    if (index === -1) throw this.activityNotFound();
    await this.storage.delete(images[index].key);
    // Re-check after the await: an overlapping removal may have taken it.
    const current = images.findIndex((image) => image._id === imageId);
    if (current === -1) throw this.activityNotFound();
    images.splice(current, 1);
    found.itinerary.updatedAt = new Date();
  }

  private findImageActivity(
    activityId: string,
    userId: string,
  ): {
    itinerary: ItineraryDetailView;
    dayIndex: number;
    activityIndex: number;
  } {
    for (const itinerary of this.owned.values()) {
      if (itinerary.ownerId !== userId) continue;
      for (let dayIndex = 0; dayIndex < itinerary.days.length; dayIndex++) {
        const activityIndex = itinerary.days[dayIndex].activities.findIndex(
          (activity) => activity._id === activityId,
        );
        if (activityIndex !== -1) {
          return { itinerary, dayIndex, activityIndex };
        }
      }
    }
    throw this.activityNotFound();
  }

  private activityNotFound(): NotFoundException {
    return new NotFoundException({
      code: ErrorCode.NotFound,
      message: 'Itinerary activity not found',
    });
  }

  private imageLimitExceeded(): BadRequestException {
    return new BadRequestException({
      code: ErrorCode.LimitExceeded,
      message: `An activity can have at most ${MAX_IMAGES_PER_ITEM} images`,
    });
  }

  private imageCleanupConflict(): ConflictException {
    return new ConflictException({
      code: ErrorCode.ConcurrentChange,
      message: 'Itinerary changed during image cleanup. Please retry deletion.',
    });
  }

  private imageKeysOf(
    days: readonly { activities: ActivityView[] }[],
  ): string[] {
    return days.flatMap((day) =>
      day.activities.flatMap((activity) =>
        activity.images.map((image) => image.key),
      ),
    );
  }

  private async deleteImageFiles(keys: readonly string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.storage.delete(key)));
  }

  async deleteDay(
    itineraryId: string,
    dayId: string,
    userId: string,
  ): Promise<void> {
    const itinerary = this.findOwned(itineraryId, userId);
    const index = itinerary.days.findIndex((day) => day._id === dayId);
    if (index === -1) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Itinerary day not found',
      });
    }
    const removed = structuredClone(itinerary.days[index]);
    await this.deleteImageFiles(this.imageKeysOf([removed]));
    const current = this.findOwned(itineraryId, userId);
    const currentIndex = current.days.findIndex((day) => day._id === dayId);
    if (currentIndex === -1) throw this.activityNotFound();
    if (!isDeepStrictEqual(current.days[currentIndex], removed)) {
      throw this.imageCleanupConflict();
    }
    // The day's activities and budget entries are embedded in it; transport
    // costs live in a separate array and must be filtered (ITN-07).
    itinerary.days.splice(currentIndex, 1);
    itinerary.transportCosts = withoutTransportCostsOf(
      itinerary.transportCosts,
      dayId,
    );
    itinerary.dayCount = itinerary.days.length;
    itinerary.updatedAt = new Date();
  }

  async reorderDays(
    itineraryId: string,
    dto: ReorderDaysDto,
    userId: string,
  ): Promise<ItineraryDetailView> {
    const itinerary = this.findOwned(itineraryId, userId);
    const days = itinerary.days;
    // Mirror the service's permutation check: the fake must fail with the
    // same 400 VALIDATION_FAILED shape, never a TypeError or a partial write.
    const value = dto?.dayIds;
    if (!Array.isArray(value)) {
      throw this.invalidField('dayIds', 'dayIds must be an array');
    }
    if (value.some((id) => typeof id !== 'string')) {
      throw this.invalidField('dayIds', 'dayIds must contain day IDs');
    }
    const ids = (value as string[]).map((id) => id.toLowerCase());
    if (ids.length !== days.length) {
      throw this.invalidField(
        'dayIds',
        `dayIds must list all ${days.length} days`,
      );
    }
    const known = new Set(days.map((day) => day._id.toLowerCase()));
    if (ids.some((id) => !/^[0-9a-f]{24}$/.test(id) || !known.has(id))) {
      throw this.invalidField('dayIds', 'dayIds must be current day IDs');
    }
    if (new Set(ids).size !== ids.length) {
      throw this.invalidField('dayIds', 'dayIds must not contain duplicates');
    }
    const ordered = orderDaysById(days, ids, (day) => day._id.toLowerCase());
    const unchanged = itinerary.days.every(
      (day, index) => day._id === ordered[index]._id,
    );
    if (!unchanged) {
      itinerary.days = ordered;
      itinerary.dayCount = ordered.length;
      itinerary.updatedAt = new Date();
    }
    return this.toDetail(itinerary);
  }

  /** ITN-14: mirrors the service's ownership, validation and day checks. */
  async addBudgetEntry(
    itineraryId: string,
    dayId: string,
    dto: CreateBudgetEntryDto,
    userId: string,
  ): Promise<BudgetEntryView> {
    const itinerary = this.findOwned(itineraryId, userId);
    await validateBudgetEntry(dto, this.referenceData, true);
    const day = itinerary.days.find((candidate) => candidate._id === dayId);
    if (!day) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Itinerary day not found',
      });
    }
    const entry: BudgetEntryView = {
      _id: (this.nextId++).toString(16).padStart(24, '0'),
      category: dto.category,
      amountMinor: dto.amountMinor,
      currency: dto.currency,
      ...(dto.note !== undefined ? { note: dto.note } : {}),
    };
    day.budgetEntries.push(entry);
    itinerary.updatedAt = new Date();
    return structuredClone(entry);
  }

  async updateBudgetEntry(
    budgetId: string,
    dto: UpdateBudgetEntryDto,
    userId: string,
  ): Promise<BudgetEntryView> {
    const { itinerary, entry } = this.findOwnedBudgetEntry(budgetId, userId);
    await validateBudgetEntry(dto, this.referenceData, false);
    for (const field of [
      'category',
      'amountMinor',
      'currency',
      'note',
    ] as const) {
      if (dto[field] !== undefined) {
        Object.assign(entry, { [field]: dto[field] });
        itinerary.updatedAt = new Date();
      }
    }
    return structuredClone(entry);
  }

  async deleteBudgetEntry(budgetId: string, userId: string): Promise<void> {
    const { itinerary, entry } = this.findOwnedBudgetEntry(budgetId, userId);
    for (const day of itinerary.days) {
      day.budgetEntries = day.budgetEntries.filter(
        (candidate) => candidate._id !== entry._id,
      );
    }
    itinerary.updatedAt = new Date();
  }

  /** ITN-14/18: the same pure roll-up and converter as the real service. */
  async getBudgetSummary(
    itineraryId: string,
    userId: string,
  ): Promise<BudgetSummaryView> {
    const itinerary = this.toDetail(this.findOwned(itineraryId, userId));
    return buildBudgetSummary(
      this.toBudgetInput(itinerary),
      this.converter,
      this.preferredCurrency,
    );
  }

  private toBudgetInput(itinerary: ItineraryDetailView): BudgetSummaryInput {
    return {
      startDate: toDateOnly(itinerary.startDate),
      days: itinerary.days.map((day) => ({
        _id: day._id,
        cityId: day.cityId,
        budgetEntries: day.budgetEntries,
        activities: day.activities,
        bookings: day.bookings,
      })),
      transportCosts: itinerary.transportCosts.map((cost) => ({
        dayId: cost.dayId,
        amountMinor: cost.amountMinor,
        currency: cost.currency,
      })),
    };
  }

  async addTransportCost(
    itineraryId: string,
    dto: CreateTransportCostDto,
    userId: string,
  ): Promise<TransportCostView> {
    this.findOwned(itineraryId, userId);
    await validateTransportCost(dto, this.referenceData, true);
    const itinerary = this.findOwned(itineraryId, userId);
    if (!itinerary.days.some((day) => day._id === dto.dayId.toLowerCase())) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Itinerary day not found',
      });
    }
    const cost: TransportCostView = {
      _id: (this.nextId++).toString(16).padStart(24, '0'),
      dayId: dto.dayId.toLowerCase(),
      mode: dto.mode,
      fromCityId: dto.fromCityId,
      toCityId: dto.toCityId,
      amountMinor: dto.amountMinor,
      currency: dto.currency,
    };
    itinerary.transportCosts.push(cost);
    itinerary.updatedAt = new Date();
    return structuredClone(cost);
  }

  async updateTransportCost(
    costId: string,
    dto: UpdateTransportCostDto,
    userId: string,
  ): Promise<TransportCostView> {
    this.findOwnedTransportCost(costId, userId);
    await validateTransportCost(dto, this.referenceData, false);
    const { itinerary, cost } = this.findOwnedTransportCost(costId, userId);
    if (
      dto.dayId !== undefined &&
      !itinerary.days.some((day) => day._id === dto.dayId?.toLowerCase())
    ) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Itinerary day not found',
      });
    }
    let changed = false;
    for (const field of [
      'mode',
      'fromCityId',
      'toCityId',
      'currency',
    ] as const) {
      if (dto[field] !== undefined) {
        Object.assign(cost, { [field]: dto[field] });
        changed = true;
      }
    }
    if (dto.dayId !== undefined) {
      cost.dayId = dto.dayId.toLowerCase();
      changed = true;
    }
    if (dto.amountMinor !== undefined) {
      cost.amountMinor = dto.amountMinor;
      changed = true;
    }
    if (changed) itinerary.updatedAt = new Date();
    return structuredClone(cost);
  }

  async deleteTransportCost(costId: string, userId: string): Promise<void> {
    const { itinerary, cost } = this.findOwnedTransportCost(costId, userId);
    itinerary.transportCosts = itinerary.transportCosts.filter(
      (entry) => entry._id !== cost._id,
    );
    itinerary.updatedAt = new Date();
  }

  private findOwnedBudgetEntry(
    budgetId: string,
    userId: string,
  ): { itinerary: ItineraryDetailView; entry: BudgetEntryView } {
    if (typeof budgetId !== 'string' || !/^[0-9a-f]{24}$/i.test(budgetId)) {
      this.invalidField('budgetId', 'must be a valid ObjectId');
    }
    for (const itinerary of this.owned.values()) {
      if (itinerary.ownerId !== userId) continue;
      for (const day of itinerary.days) {
        const entry = day.budgetEntries.find(
          (candidate) => candidate._id === budgetId.toLowerCase(),
        );
        if (entry) return { itinerary, entry };
      }
    }
    throw new NotFoundException({
      code: ErrorCode.NotFound,
      message: 'Itinerary not found',
    });
  }

  private findOwnedTransportCost(
    costId: string,
    userId: string,
  ): { itinerary: ItineraryDetailView; cost: TransportCostView } {
    if (typeof costId !== 'string' || !/^[0-9a-f]{24}$/i.test(costId)) {
      this.invalidField('costId', 'must be a valid ObjectId');
    }
    for (const itinerary of this.owned.values()) {
      if (itinerary.ownerId !== userId) continue;
      const cost = itinerary.transportCosts.find(
        (entry) => entry._id === costId.toLowerCase(),
      );
      if (cost) return { itinerary, cost };
    }
    throw new NotFoundException({
      code: ErrorCode.NotFound,
      message: 'Itinerary not found',
    });
  }

  invalidField(field: string, message: string): never {
    throw new BadRequestException({
      code: ErrorCode.ValidationFailed,
      message: 'Validation failed',
      details: [{ field, message }],
    });
  }

  /** ITN-20: the real service's `public | private` check and 400 shape. */
  private parseVisibility(value: unknown): ItineraryVisibility {
    if (
      value === ItineraryVisibility.PUBLIC ||
      value === ItineraryVisibility.PRIVATE
    ) {
      return value;
    }
    throw this.invalidField(
      'visibility',
      'visibility must be public or private',
    );
  }

  /** BLG-12/ITN-20: the same defaults and 1-50 limit the real service enforces. */
  private parsePublicQuery(query: PublicItineraryQuery): {
    page: number;
    limit: number;
  } {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    if (!Number.isInteger(page) || page < 1) {
      throw this.invalidField('page', 'page must be an integer of at least 1');
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw this.invalidField(
        'limit',
        'limit must be an integer between 1 and 50',
      );
    }
    return { page, limit };
  }

  /** Drops the seed-only moderation flags from a public summary. */
  private withoutSeedFlags(
    itinerary: FakePublicItinerarySeed,
  ): PublicItinerarySummary {
    return {
      id: itinerary.id,
      ownerId: itinerary.ownerId,
      title: itinerary.title,
      countryCodes: [...itinerary.countryCodes],
      startDate: itinerary.startDate,
      dayCount: itinerary.dayCount,
      cityIds: [...itinerary.cityIds],
      updatedAt: itinerary.updatedAt,
    };
  }

  private findOwned(itineraryId: string, userId: string): ItineraryDetailView {
    const itinerary = this.owned.get(itineraryId);
    if (!itinerary || itinerary.ownerId !== userId) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Itinerary not found',
      });
    }
    return itinerary;
  }

  /**
   * A copy with what the real service computes on read: day numbers, dates and
   * the city groups, so a changed `startDate` moves them too (ITN-05, ITN-09).
   */
  private toDetail(itinerary: ItineraryDetailView): ItineraryDetailView {
    const startDate = toDateOnly(itinerary.startDate);
    const days = itinerary.days.map((day, index) => ({
      ...structuredClone(day),
      dayNumber: dayNumber(index),
      date: dayDate(startDate, index),
    }));
    return {
      ...structuredClone(itinerary),
      days,
      cityGroups: cityGroups(days, startDate),
    };
  }

  private toSummary(itinerary: ItineraryDetailView): ItinerarySummary {
    return {
      _id: itinerary._id,
      ownerId: itinerary.ownerId,
      title: itinerary.title,
      countryCodes: [...itinerary.countryCodes],
      startDate: itinerary.startDate,
      dayCount: itinerary.dayCount,
      visibility: itinerary.visibility,
      createdAt: itinerary.createdAt,
      updatedAt: itinerary.updatedAt,
    };
  }

  /**
   * BLG-12: the public summary the real service builds from its collection,
   * with `startDate` as a `Date` and `cityIds` sorted like `$sortArray`.
   */
  private toPublicSummary(
    itinerary: ItineraryDetailView,
  ): PublicItinerarySummary {
    return {
      id: itinerary._id,
      ownerId: itinerary.ownerId,
      title: itinerary.title,
      countryCodes: [...itinerary.countryCodes],
      startDate: toDateOnly(itinerary.startDate),
      dayCount: itinerary.dayCount,
      cityIds: [...new Set(itinerary.days.map((day) => day.cityId))].sort(),
      updatedAt: itinerary.updatedAt,
    };
  }
}
