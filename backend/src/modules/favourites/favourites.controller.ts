import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { Paginated } from '../../common/pagination/paginated.js';
import { Role, type AuthUser } from '../accounts/auth/auth.types.js';
import { CurrentUser, Roles } from '../accounts/auth/decorators.js';
import {
  FavouriteHotelSummaryDto,
  FavouriteItemResponseDto,
  FavouriteItinerarySummaryDto,
  PaginatedFavouritesResponseDto,
} from './dto/favourite.response.dto.js';
import { ListFavouritesQueryDto } from './dto/list-favourites-query.dto.js';
import { RemoveFavouriteParamsDto } from './dto/remove-favourite-params.dto.js';
import { SaveFavouriteDto } from './dto/save-favourite.dto.js';
import { FavouritesService } from './favourites.service.js';
import type { FavouriteItemView } from './favourites.types.js';
import { FavouriteTargetType } from './schemas/favourite.schema.js';

@ApiTags('favourites')
@ApiCookieAuth()
@ApiExtraModels(FavouriteHotelSummaryDto, FavouriteItinerarySummaryDto)
@Roles(Role.USER)
@Controller('favourites')
export class FavouritesController {
  constructor(private readonly favouritesService: FavouritesService) {}

  @Post()
  @ApiOperation({
    summary: 'BON-02 Save a hotel or public itinerary to favourites',
  })
  @ApiCreatedResponse({
    description: 'Favourite saved',
    type: FavouriteItemResponseDto,
  })
  @ApiOkResponse({
    description: 'Target was already saved; returns existing favourite',
    type: FavouriteItemResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid targetType or targetId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Registered user role required' })
  @ApiNotFoundResponse({
    description: 'Target does not exist or is not publicly visible',
  })
  async save(
    @Body() dto: SaveFavouriteDto,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<FavouriteItemView> {
    const { favourite, created } = await this.favouritesService.save(
      user.id,
      dto,
    );
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return favourite;
  }

  @Get()
  @ApiOperation({
    summary: "BON-02 List the current user's saved favourites",
  })
  @ApiOkResponse({ type: PaginatedFavouritesResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid filter or pagination query' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Registered user role required' })
  list(
    @Query() query: ListFavouritesQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<Paginated<FavouriteItemView>> {
    return this.favouritesService.list(user.id, query);
  }

  @Delete(':targetType/:targetId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'BON-02 Remove a hotel or itinerary from favourites',
  })
  @ApiParam({ name: 'targetType', enum: Object.values(FavouriteTargetType) })
  @ApiParam({ name: 'targetId', type: String })
  @ApiNoContentResponse({ description: 'Favourite removed' })
  @ApiBadRequestResponse({ description: 'Invalid targetType or targetId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Registered user role required' })
  @ApiNotFoundResponse({ description: 'Favourite not found' })
  async remove(
    @Param() params: RemoveFavouriteParamsDto,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.favouritesService.remove(
      user.id,
      params.targetType,
      params.targetId,
    );
  }
}
