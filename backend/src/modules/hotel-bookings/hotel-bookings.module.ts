import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HotelsModule } from '../hotels/hotels.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import { ModerationModule } from '../moderation/moderation.module.js';
import { HotelActiveBookings } from './hotel-active-bookings.js';
import { HotelBookingsController } from './hotel-bookings.controller.js';
import { HotelReviewReportableContent } from './hotel-review-reportable-content.js';
import { HotelReviewsController } from './hotel-reviews.controller.js';
import { HotelReviewsService } from './hotel-reviews.service.js';
import { newReservationReference } from './booking-reference.js';
import { HotelBookingsService } from './hotel-bookings.service.js';
import { HotelCancellationService } from './hotel-cancellation.service.js';
import {
  HotelConfirmationService,
  RESERVATION_REFERENCE,
} from './hotel-confirmation.service.js';
import { HotelHoldExpiryJob } from './hotel-hold-expiry.job.js';
import { HotelHoldService } from './hotel-hold.service.js';
import { HotelPayableBooking } from './hotel-payable-booking.js';
import { ItineraryBookingModule } from '../itineraries/ports/itinerary-booking.module.js';
import { HotelItineraryBooking } from './hotel-itinerary-booking.js';
import { HotelModeratorController } from './hotel-moderator.controller.js';
import { HotelModeratorService } from './hotel-moderator.service.js';
import { HotelReservationsService } from './hotel-reservations.service.js';
import { HotelStayCompletionJob } from './hotel-stay-completion.job.js';
import {
  HotelReservation,
  HotelReservationSchema,
} from './schemas/hotel-reservation.schema.js';
import { Review, ReviewSchema } from './schemas/review.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HotelReservation.name, schema: HotelReservationSchema },
      { name: Review.name, schema: ReviewSchema },
    ]),
    // hotel-bookings may call hotels (data-model 6.1).
    HotelsModule,
    // Registers HotelPayableBooking with payments' registry (PAY-01).
    PaymentsModule,
    AccountsModule,
    ModerationModule,
    ItineraryBookingModule,
  ],
  controllers: [
    HotelBookingsController,
    HotelModeratorController,
    HotelReviewsController,
  ],
  providers: [
    HotelBookingsService,
    HotelReviewsService,
    HotelReviewReportableContent,
    HotelModeratorService,
    HotelCancellationService,
    HotelActiveBookings,
    HotelHoldService,
    HotelReservationsService,
    HotelPayableBooking,
    HotelItineraryBooking,
    HotelHoldExpiryJob,
    HotelStayCompletionJob,
    HotelConfirmationService,
    // The real reference maker; tests swap it to choose the references.
    { provide: RESERVATION_REFERENCE, useValue: newReservationReference },
  ],
  exports: [HotelBookingsService],
})
export class HotelBookingsModule {}
