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
import { CurrentUser } from '../accounts/auth/decorators.js';
import { BookingSeatResponseDto } from '../flights/dto/seat-map.response.dto.js';
import { SelectSeatDto } from '../flights/dto/select-seat.dto.js';
import type { BookingSeatView } from '../flights/flights.types.js';
import { SeatSelectionService } from '../flights/seat-selection.service.js';

/** Booking-owned endpoints combining booking ownership with flights' seat assignments (FLT-28). */
@ApiTags('flights')
@ApiCookieAuth()
@Controller('flight-bookings')
export class FlightSeatSelectionController {
  constructor(private readonly seats: SeatSelectionService) {}

  @Get(':id/seats')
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

  @Patch(':id/seat')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'FLT-28 Choose, change or release a passenger’s seat',
    description:
      'Only on an unexpired pending or confirmed booking of a scheduled flight before departure. Infants take no seat. `seatNumber: null` releases the seat. Returns all seats of the booking.',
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
