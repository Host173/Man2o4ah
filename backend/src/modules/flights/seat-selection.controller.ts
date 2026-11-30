import { Controller, Get, Param } from '@nestjs/common';
import { IsObjectIdPipe } from '@nestjs/mongoose';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../accounts/auth/decorators.js';
import { FlightSeatMapResponseDto } from './dto/seat-map.response.dto.js';
import { SeatSelectionService } from './seat-selection.service.js';

/** Public flight seat map (FLT-28); booking-owned routes live in flight-bookings. */
@ApiTags('flights')
@Controller()
export class SeatSelectionController {
  constructor(private readonly seats: SeatSelectionService) {}

  @Get('flights/:id/seats')
  @Public()
  @ApiOperation({
    summary: 'FLT-28 Show the seat map of a flight',
    description:
      'Every cabin’s seats, numbered row by row from 1A, with whether each is free. Numbers restart in every cabin.',
  })
  @ApiParam({ name: 'id', type: String })
  @ApiOkResponse({ type: FlightSeatMapResponseDto })
  @ApiBadRequestResponse({
    description: 'VALIDATION_FAILED: malformed flight ID',
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND: no such flight' })
  async getSeatMap(
    @Param('id', IsObjectIdPipe) id: string,
  ): Promise<FlightSeatMapResponseDto> {
    return FlightSeatMapResponseDto.fromView(await this.seats.getSeatMap(id));
  }
}
