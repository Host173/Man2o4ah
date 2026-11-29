import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId, IsString, Matches, ValidateIf } from 'class-validator';
import type { SelectSeatInput } from '../flights.types.js';

export class SelectSeatDto implements SelectSeatInput {
  @ApiProperty({
    description: 'A flight of this booking (`segments[].flightId`)',
  })
  @IsMongoId()
  flightId!: string;

  @ApiProperty({
    description: 'A passenger of this booking (`passengers[]._id`)',
  })
  @IsMongoId()
  passengerId!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '12C',
    description:
      'Row and letter from the seat map (GET /api/flights/:id/seats); `null` releases the passenger’s seat',
  })
  @ValidateIf((_dto, value) => value !== null)
  @IsString()
  @Matches(/^[1-9]\d{0,3}[A-Z]$/, {
    message: 'seatNumber must be a row and a letter, e.g. 12C',
  })
  seatNumber!: string | null;
}
