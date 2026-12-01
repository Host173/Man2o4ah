import { Injectable, NotFoundException } from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type {
  SeatableBooking,
  SeatableBookingSource,
} from '../flights/ports/seatable-booking.port.js';
import { SeatableBookingRegistry } from '../flights/ports/seatable-booking.registry.js';
import { FlightBooking } from './schemas/flight-booking.schema.js';

/** Publishes owned booking views to seat selection without exporting a model (FLT-28). */
@Injectable()
export class FlightSeatableBooking
  implements SeatableBookingSource, OnModuleInit
{
  constructor(
    private readonly registry: SeatableBookingRegistry,
    @InjectModel(FlightBooking.name)
    private readonly bookings: Model<FlightBooking>,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  async getSeatable(
    bookingId: string,
    userId: string,
  ): Promise<SeatableBooking> {
    if (!Types.ObjectId.isValid(bookingId) || !Types.ObjectId.isValid(userId)) {
      throw notFound();
    }
    const booking = await this.bookings
      .findOne({ _id: bookingId, userId })
      .select({ status: 1, holdExpiresAt: 1, segments: 1, passengers: 1 })
      .lean()
      .exec();
    if (!booking) throw notFound();
    return {
      id: booking._id.toHexString(),
      status: booking.status,
      holdExpiresAt: booking.holdExpiresAt,
      segments: booking.segments.map((segment) => ({
        flightId: segment.flightId.toHexString(),
        cabinId: segment.cabinId.toHexString(),
      })),
      passengers: booking.passengers.map((passenger) => ({
        id: (
          passenger as typeof passenger & { _id: Types.ObjectId }
        )._id.toHexString(),
        type: passenger.type,
      })),
    };
  }
}

function notFound(): NotFoundException {
  return new NotFoundException({
    code: ErrorCode.NotFound,
    message: 'Booking not found',
  });
}
