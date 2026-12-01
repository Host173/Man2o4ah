import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsMongoId } from 'class-validator';
import { FavouriteTargetType } from '../schemas/favourite.schema.js';

/** Path params for `DELETE /api/favourites/:targetType/:targetId` (`BON-02`). */
export class RemoveFavouriteParamsDto {
  @ApiProperty({
    enum: Object.values(FavouriteTargetType),
    example: FavouriteTargetType.HOTEL,
  })
  @IsEnum(FavouriteTargetType)
  targetType!: FavouriteTargetType;

  @ApiProperty({ example: '6736f0b2c5a1b2c3d4e5f601' })
  @IsMongoId()
  targetId!: string;
}
