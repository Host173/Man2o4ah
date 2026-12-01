import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { LinkItineraryBookingDto } from './dto/link-itinerary-booking.dto.js';
import type { BookingCostView } from './itineraries.types.js';
import { ItineraryBookingRegistry } from './ports/itinerary-booking.registry.js';
import { Itinerary } from './schemas/itinerary.schema.js';

@Injectable()
export class ItineraryBookings {
  constructor(
    @InjectModel(Itinerary.name)
    private readonly itineraries: Model<Itinerary>,
    private readonly sources: ItineraryBookingRegistry,
  ) {}

  /** ITN-27: attaches one owned booked flight/hotel and its price snapshot to one day. */
  async link(
    itineraryId: string,
    dto: LinkItineraryBookingDto,
    userId: string,
  ): Promise<BookingCostView> {
    const target = {
      _id: new Types.ObjectId(itineraryId),
      ownerId: new Types.ObjectId(userId),
      'days._id': new Types.ObjectId(dto.dayId),
    };
    if (!(await this.itineraries.exists(target))) throw notFound();

    const booking = await this.sources
      .get(dto.bookingType)
      .getBooking(dto.bookingId, userId);
    if (booking.status !== 'confirmed' && booking.status !== 'completed') {
      throw new ConflictException({
        code: ErrorCode.InvalidStatusTransition,
        message: 'Only confirmed or completed bookings can be linked',
      });
    }
    const snapshot = {
      _id: new Types.ObjectId(),
      bookingId: new Types.ObjectId(dto.bookingId),
      bookingType: dto.bookingType,
      amountMinor: booking.amountMinor,
      currency: booking.currency,
    };
    const result = await this.itineraries.updateOne(
      {
        ...target,
        // Check every day in the same atomic write, not just the destination.
        days: {
          $not: {
            $elemMatch: {
              bookings: {
                $elemMatch: {
                  bookingType: snapshot.bookingType,
                  bookingId: snapshot.bookingId,
                },
              },
            },
          },
        },
      },
      { $push: { 'days.$[day].bookings': snapshot } },
      {
        arrayFilters: [{ 'day._id': target['days._id'] }],
        runValidators: true,
      },
    );
    if (result.matchedCount === 0) {
      if (!(await this.itineraries.exists(target))) throw notFound();
      throw new ConflictException({
        code: ErrorCode.Conflict,
        message: 'This booking is already linked to the itinerary',
      });
    }
    return {
      ...snapshot,
      _id: snapshot._id.toHexString(),
      bookingId: snapshot.bookingId.toHexString(),
    };
  }
}

function notFound(): NotFoundException {
  return new NotFoundException({
    code: ErrorCode.NotFound,
    message: 'Itinerary or day not found',
  });
}
