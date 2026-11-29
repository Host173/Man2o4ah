import { Body, Controller, Get, Header, Param, Patch } from '@nestjs/common';
import { IsObjectIdPipe } from '@nestjs/mongoose';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../accounts/auth/auth.types.js';
import { CurrentUser, Public } from '../accounts/auth/decorators.js';
import {
  BookingSeatResponseDto,
  FlightSeatMapResponseDto,
} from './dto/seat-map.response.dto.js';
import { SelectSeatDto } from './dto/select-seat.dto.js';
import type { BookingSeatView } from './flights.types.js';
import { SeatSelectionService } from './seat-selection.service.js';

/** Seat selection (FLT-28). The booking routes answer 404 for anyone but the owner (ACC-11). */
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

  @Get('flight-bookings/:id/seats')
  @ApiCookieAuth()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'FLT-28 Show the seats chosen on my flight booking',
  })
  @ApiParam({ name: 'id', type: String })
  @ApiOkResponse({ type: [BookingSeatResponseDto] })
  @ApiBadRequestResponse({
    description: 'VALIDATION_FAILED: malformed booking ID',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiNotFoundResponse({
    description: 'NOT_FOUND: no such booking, or another user’s',
  })
  getBookingSeats(
    @Param('id', IsObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<BookingSeatView[]> {
    return this.seats.getBookingSeats(id, user.id);
  }

  @Patch('flight-bookings/:id/seat')
  @ApiCookieAuth()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'FLT-28 Choose, change or release a passenger’s seat',
    description:
      'Only on a pending or confirmed booking of a scheduled flight before departure. Infants take no seat. `seatNumber: null` releases the seat. Returns all seats of the booking.',
  })
  @ApiParam({ name: 'id', type: String })
  @ApiOkResponse({ type: [BookingSeatResponseDto] })
  @ApiBadRequestResponse({
    description:
      'VALIDATION_FAILED: malformed body, flight or passenger not in the booking, an infant, or a seat not in the booked cabin',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiNotFoundResponse({
    description: 'NOT_FOUND: no such booking, or another user’s',
  })
  @ApiConflictResponse({
    description:
      'SEATS_UNAVAILABLE: seat taken; INVALID_STATUS_TRANSITION: booking or flight no longer allows seat selection; CONCURRENT_CHANGE: the same passenger’s seat changed at the same time',
  })
  selectSeat(
    @Param('id', IsObjectIdPipe) id: string,
    @Body() input: SelectSeatDto,
    @CurrentUser() user: AuthUser,
  ): Promise<BookingSeatView[]> {
    return this.seats.selectSeat(id, user.id, input);
  }
}
