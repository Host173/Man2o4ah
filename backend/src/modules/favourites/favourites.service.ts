import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model, QueryFilter } from 'mongoose';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { paginate } from '../../common/pagination/paginate.js';
import type { Paginated } from '../../common/pagination/paginated.js';
import { HotelsService } from '../hotels/hotels.service.js';
import { ItinerariesService } from '../itineraries/itineraries.service.js';
import type { ListFavouritesQueryDto } from './dto/list-favourites-query.dto.js';
import type { SaveFavouriteDto } from './dto/save-favourite.dto.js';
import type {
  FavouriteItemView,
  FavouriteSummary,
} from './favourites.types.js';
import { Favourite, FavouriteTargetType } from './schemas/favourite.schema.js';

const DUPLICATE_KEY = 11000;

interface LeanFavourite {
  _id: Types.ObjectId;
  targetType: FavouriteTargetType;
  targetId: Types.ObjectId;
  createdAt: Date;
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === DUPLICATE_KEY
  );
}

/**
 * BON-02: registered users' saved favourites (hotels and public itineraries).
 * Owns `favourites` and reads target details solely via `HotelsService` and
 * `ItinerariesService`.
 */
@Injectable()
export class FavouritesService {
  constructor(
    @InjectModel(Favourite.name)
    private readonly favouriteModel: Model<Favourite>,
    private readonly hotelsService: HotelsService,
    private readonly itinerariesService: ItinerariesService,
  ) {}

  async save(
    userId: string,
    dto: SaveFavouriteDto,
  ): Promise<{ favourite: FavouriteItemView; created: boolean }> {
    const summary = await this.resolveVisibleSummary(
      dto.targetType,
      dto.targetId,
    );

    const userObjectId = new Types.ObjectId(userId);
    const targetObjectId = new Types.ObjectId(dto.targetId);

    try {
      const created = await this.favouriteModel.create({
        userId: userObjectId,
        targetType: dto.targetType,
        targetId: targetObjectId,
      });
      return {
        created: true,
        favourite: {
          _id: created._id.toHexString(),
          targetType: created.targetType,
          targetId: created.targetId.toHexString(),
          savedAt: created.createdAt,
          available: true,
          summary,
        },
      };
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;

      const existing = await this.favouriteModel
        .findOne(
          {
            userId: userObjectId,
            targetType: dto.targetType,
            targetId: targetObjectId,
          },
          { targetType: 1, targetId: 1, createdAt: 1 },
        )
        .lean<LeanFavourite>()
        .exec();
      if (!existing) throw this.notFound();

      return {
        created: false,
        favourite: {
          _id: existing._id.toHexString(),
          targetType: existing.targetType,
          targetId: existing.targetId.toHexString(),
          savedAt: existing.createdAt,
          available: true,
          summary,
        },
      };
    }
  }

  async remove(
    userId: string,
    targetType: FavouriteTargetType,
    targetId: string,
  ): Promise<void> {
    const deleted = await this.favouriteModel
      .findOneAndDelete({
        userId: new Types.ObjectId(userId),
        targetType,
        targetId: new Types.ObjectId(targetId),
      })
      .lean()
      .exec();
    if (!deleted) throw this.notFound();
  }

  async list(
    userId: string,
    query: ListFavouritesQueryDto,
  ): Promise<Paginated<FavouriteItemView>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const filter: QueryFilter<Favourite> = {
      userId: new Types.ObjectId(userId),
      ...(query.type !== undefined ? { targetType: query.type } : {}),
    };

    const result = await paginate(
      this.favouriteModel,
      filter,
      { page, limit },
      {
        sort: { createdAt: -1, _id: -1 },
        projection: { targetType: 1, targetId: 1, createdAt: 1 },
      },
    );

    const rows = result.items as unknown as LeanFavourite[];
    if (rows.length === 0) {
      return { ...result, items: [] };
    }

    const hotelIds = rows
      .filter((r) => r.targetType === FavouriteTargetType.HOTEL)
      .map((r) => r.targetId.toHexString());
    const itineraryIds = rows
      .filter((r) => r.targetType === FavouriteTargetType.ITINERARY)
      .map((r) => r.targetId.toHexString());

    const [hotelViews, itineraryViews] = await Promise.all([
      hotelIds.length > 0
        ? this.hotelsService.getPublicViewsByIds(hotelIds)
        : Promise.resolve(new Map()),
      itineraryIds.length > 0
        ? this.itinerariesService.getPublicViewsByIds(itineraryIds)
        : Promise.resolve(new Map()),
    ]);

    const items: FavouriteItemView[] = rows.map((row) => {
      const targetId = row.targetId.toHexString();
      if (row.targetType === FavouriteTargetType.HOTEL) {
        const hotel = hotelViews.get(targetId);
        return {
          _id: row._id.toHexString(),
          targetType: row.targetType,
          targetId,
          savedAt: row.createdAt,
          available: hotel !== undefined,
          summary: hotel
            ? {
                name: hotel.name,
                cityId: hotel.cityId,
                countryCode: hotel.countryCode,
              }
            : null,
        };
      }

      const itinerary = itineraryViews.get(targetId);
      return {
        _id: row._id.toHexString(),
        targetType: row.targetType,
        targetId,
        savedAt: row.createdAt,
        available: itinerary !== undefined,
        summary: itinerary
          ? {
              title: itinerary.title,
              authorName: itinerary.authorName,
              dayCount: itinerary.dayCount,
            }
          : null,
      };
    });

    return { ...result, items };
  }

  private async resolveVisibleSummary(
    targetType: FavouriteTargetType,
    targetId: string,
  ): Promise<FavouriteSummary> {
    if (targetType === FavouriteTargetType.HOTEL) {
      const hotel = await this.hotelsService.getHotel(targetId);
      if (!hotel || !hotel.isActive) throw this.notFound();
      return {
        name: hotel.name,
        cityId: hotel.cityId,
        countryCode: hotel.countryCode,
      };
    }

    const itinerary = await this.itinerariesService.getPublicById(targetId);
    return {
      title: itinerary.title,
      authorName: itinerary.authorName,
      dayCount: itinerary.dayCount,
    };
  }

  private notFound(): NotFoundException {
    return new NotFoundException({
      code: ErrorCode.NotFound,
      message: 'Favourite target not found',
    });
  }
}
