import {
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';
import type { Paginated } from '../../../common/pagination/paginated.js';
import type {
  FavouriteHotelSummary,
  FavouriteItemView,
  FavouriteItinerarySummary,
} from '../favourites.types.js';
import { FavouriteTargetType } from '../schemas/favourite.schema.js';

/** Swagger schema for a hotel summary inside a favourite item (`BON-02`). */
export class FavouriteHotelSummaryDto implements FavouriteHotelSummary {
  @ApiProperty({ example: 'Nile View Hotel' })
  name!: string;

  @ApiProperty({ example: 'cairo' })
  cityId!: string;

  @ApiProperty({ example: 'EG' })
  countryCode!: string;
}

/** Swagger schema for an itinerary summary inside a favourite item (`BON-02`). */
export class FavouriteItinerarySummaryDto implements FavouriteItinerarySummary {
  @ApiProperty({ example: 'Cairo Weekend' })
  title!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Aisha' })
  authorName!: string | null;

  @ApiProperty({ example: 3 })
  dayCount!: number;
}

/** Swagger response model for a favourite item (`BON-02`). */
export class FavouriteItemResponseDto implements FavouriteItemView {
  @ApiProperty({ example: '6736f0b2c5a1b2c3d4e5f610' })
  _id!: string;

  @ApiProperty({
    enum: Object.values(FavouriteTargetType),
    example: FavouriteTargetType.HOTEL,
  })
  targetType!: FavouriteTargetType;

  @ApiProperty({ example: '6736f0b2c5a1b2c3d4e5f601' })
  targetId!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-01T10:00:00.000Z',
  })
  savedAt!: Date;

  @ApiProperty({ example: true })
  available!: boolean;

  @ApiPropertyOptional({
    nullable: true,
    oneOf: [
      { $ref: getSchemaPath(FavouriteHotelSummaryDto) },
      { $ref: getSchemaPath(FavouriteItinerarySummaryDto) },
    ],
  })
  summary!: FavouriteHotelSummaryDto | FavouriteItinerarySummaryDto | null;
}

/** Swagger response model for `GET /api/favourites` (`BON-02`). */
export class PaginatedFavouritesResponseDto implements Paginated<FavouriteItemResponseDto> {
  @ApiProperty({ type: [FavouriteItemResponseDto] })
  items!: FavouriteItemResponseDto[];

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 1 })
  total!: number;

  @ApiProperty({ example: 1 })
  totalPages!: number;
}
