import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsMongoId } from 'class-validator';
import { BookingType } from '../../../common/database/booking-type.js';

export class LinkItineraryBookingDto {
  @ApiProperty({
    description: 'A day of this itinerary',
    example: '6736f0b2c5a1b2c3d4e5f604',
  })
  @IsMongoId()
  dayId!: string;

  @ApiProperty({
    enum: Object.values(BookingType),
    example: BookingType.FLIGHT,
  })
  @IsEnum(BookingType)
  bookingType!: BookingType;

  @ApiProperty({
    description: 'An owned confirmed or completed booking',
    example: '6736f0b2c5a1b2c3d4e5f607',
  })
  @IsMongoId()
  bookingId!: string;
}
