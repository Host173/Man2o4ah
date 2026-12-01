import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/pagination/pagination-query.dto.js';
import { FavouriteTargetType } from '../schemas/favourite.schema.js';

/** Query parameters for `GET /api/favourites` (`BON-02`). */
export class ListFavouritesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: Object.values(FavouriteTargetType),
    example: FavouriteTargetType.HOTEL,
    description: 'Optional filter by targetType (hotel or itinerary)',
  })
  @IsOptional()
  @IsEnum(FavouriteTargetType)
  type?: FavouriteTargetType;
}
