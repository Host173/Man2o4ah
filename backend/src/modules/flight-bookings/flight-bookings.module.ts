import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FlightsModule } from '../flights/flights.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import { FlightActiveBookings } from './flight-active-bookings.js';
import { FlightBookingsController } from './flight-bookings.controller.js';
import { FlightSeatSelectionController } from './flight-seat-selection.controller.js';
import { FlightSeatableBooking } from './flight-seatable-booking.js';
import { FlightModeratorBookingsController } from './flight-moderator-bookings.controller.js';
import { FlightModeratorBookingsService } from './flight-moderator-bookings.service.js';
import { newBookingReference } from './booking-reference.js';
import { FlightBookingsService } from './flight-bookings.service.js';
import {
  BOOKING_REFERENCE,
  FlightConfirmationService,
} from './flight-confirmation.service.js';
import { FlightCancellationService } from './flight-cancellation.service.js';
import { FlightChangeExpiryJob } from './flight-change-expiry.job.js';
import { FlightChangePaymentService } from './flight-change-payment.service.js';
import { FlightChangeService } from './flight-change.service.js';
import { FlightCompletionJob } from './flight-completion.job.js';
import { FlightETicket } from './flight-e-ticket.js';
import { FlightHoldExpiryJob } from './flight-hold-expiry.job.js';
import { FlightHoldService } from './flight-hold.service.js';
import { FlightPayableBooking } from './flight-payable-booking.js';
import { ItineraryBookingModule } from '../itineraries/ports/itinerary-booking.module.js';
import { FlightItineraryBooking } from './flight-itinerary-booking.js';
import { FlightProviderCancellationService } from './flight-provider-cancellation.service.js';
import { FlightQuoteService } from './flight-quote.service.js';
import { FlightRescheduleSyncService } from './flight-reschedule-sync.service.js';
import { MyFlightBookingsService } from './my-flight-bookings.service.js';
import {
  FlightBooking,
  FlightBookingSchema,
} from './schemas/flight-booking.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: FlightBooking.name, schema: FlightBookingSchema },
    ]),
    // flight-bookings may call flights (data-model 6.1).
    FlightsModule,
    // Registers FlightPayableBooking with payments' registry (PAY-01).
    PaymentsModule,
    AccountsModule,
    ItineraryBookingModule,
  ],
  controllers: [
    FlightBookingsController,
    FlightModeratorBookingsController,
    FlightSeatSelectionController,
  ],
  providers: [
    FlightBookingsService,
    FlightActiveBookings,
    FlightQuoteService,
    FlightHoldService,
    FlightPayableBooking,
    FlightItineraryBooking,
    FlightSeatableBooking,
    FlightHoldExpiryJob,
    FlightCompletionJob,
    FlightConfirmationService,
    FlightETicket,
    FlightCancellationService,
    FlightChangeService,
    FlightChangeExpiryJob,
    FlightChangePaymentService,
    FlightProviderCancellationService,
    FlightRescheduleSyncService,
    MyFlightBookingsService,
    FlightModeratorBookingsService,
    // The real reference maker; tests swap it to choose the references.
    { provide: BOOKING_REFERENCE, useValue: newBookingReference },
  ],
  exports: [FlightBookingsService],
})
export class FlightBookingsModule {}
