import { Module } from '@nestjs/common';
import { ItineraryBookingRegistry } from './itinerary-booking.registry.js';

/** Shared port wiring only, so booking adapters do not import itinerary workflows. */
@Module({
  providers: [ItineraryBookingRegistry],
  exports: [ItineraryBookingRegistry],
})
export class ItineraryBookingModule {}
