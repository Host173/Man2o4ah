import { ApiProperty } from '@nestjs/swagger';
import type { CabinClass } from '../../../common/database/cabin-class.js';
import { CabinClass as CabinClasses } from '../../../common/database/cabin-class.js';
import type {
  BookingSeatView,
  CabinSeatMapView,
  FlightSeatMapView,
  SeatView,
} from '../flights.types.js';

export class SeatResponseDto implements SeatView {
  @ApiProperty({ example: '12C' })
  seatNumber!: string;

  @ApiProperty()
  available!: boolean;
}

export class CabinSeatMapResponseDto implements Omit<
  CabinSeatMapView,
  'cabinId' | 'seats'
> {
  @ApiProperty({ description: '`_id` of the cabin inside the flight' })
  cabinId!: string;

  @ApiProperty({ enum: Object.values(CabinClasses) })
  cabinClass!: CabinClass;

  @ApiProperty({ type: 'integer' })
  seatsPerRow!: number;

  @ApiProperty({
    description:
      'false for a cabin too large for a seat map; `seats` is then empty',
  })
  seatSelection!: boolean;

  @ApiProperty({ type: [SeatResponseDto] })
  seats!: SeatResponseDto[];
}

export class FlightSeatMapResponseDto {
  @ApiProperty()
  _id!: string;

  @ApiProperty({ type: [CabinSeatMapResponseDto] })
  cabins!: CabinSeatMapResponseDto[];

  static fromView(view: FlightSeatMapView): FlightSeatMapResponseDto {
    const result = new FlightSeatMapResponseDto();
    result._id = view.flightId;
    result.cabins = view.cabins.map((cabin) => ({ ...cabin }));
    return result;
  }
}

export class BookingSeatResponseDto implements BookingSeatView {
  @ApiProperty()
  flightId!: string;

  @ApiProperty()
  cabinId!: string;

  @ApiProperty()
  passengerId!: string;

  @ApiProperty({ example: '12C' })
  seatNumber!: string;
}
