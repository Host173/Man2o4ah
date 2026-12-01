import { Module } from '@nestjs/common';
import { FlightsModule } from '../flights/flights.module.js';
import { MongooseModule } from '@nestjs/mongoose';
import { HotelsModule } from '../hotels/hotels.module.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import { ModerationModule } from '../moderation/moderation.module.js';
import { ReferenceDataModule } from '../reference-data/reference-data.module.js';
import { BudgetsController } from './budgets.controller.js';
import { StorageModule } from '../storage/storage.module.js';
import { ActivitiesController } from './activities.controller.js';
import { ItinerariesController } from './itineraries.controller.js';
import { TransportCostsController } from './transport-costs.controller.js';
import { ItinerariesService } from './itineraries.service.js';
import { ItineraryPdf } from './itinerary-pdf.js';
import { ItineraryReportableContent } from './itinerary-reportable-content.js';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema.js';
import { ItineraryBookingModule } from './ports/itinerary-booking.module.js';
import { ItineraryBookings } from './itinerary-bookings.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Itinerary.name, schema: ItinerarySchema },
    ]),
    FlightsModule,
    HotelsModule,
    // ITN-18: the display currency is the ACC-09 preferred currency read
    // through accounts' exported service. FxService comes from AppModule and
    // is looked up lazily, so importing this module does not drag in the fx
    // model (see ItinerariesService.fx()).
    AccountsModule,
    ReferenceDataModule,
    ModerationModule,
    StorageModule,
    ItineraryBookingModule,
  ],
  controllers: [
    ItinerariesController,
    ActivitiesController,
    TransportCostsController,
    BudgetsController,
  ],
  providers: [
    ItinerariesService,
    ItineraryPdf,
    ItineraryReportableContent,
    ItineraryBookings,
  ],
  exports: [ItinerariesService],
})
export class ItinerariesModule {}
