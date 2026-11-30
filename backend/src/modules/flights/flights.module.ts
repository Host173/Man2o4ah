import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ReferenceDataModule } from '../reference-data/reference-data.module.js';
import { FlightsController } from './flights.controller.js';
import { StorageModule } from '../storage/storage.module.js';
import { AirlinesController } from './airlines.controller.js';
import { AirlinesService } from './airlines.service.js';
import { FlightsService } from './flights.service.js';
import { SeatInventory } from './seat-inventory.js';
import { SeatSelectionController } from './seat-selection.controller.js';
import { SeatSelectionService } from './seat-selection.service.js';
import { SeatableBookingRegistry } from './ports/seatable-booking.registry.js';
import { Airline, AirlineSchema } from './schemas/airline.schema.js';
import { Flight, FlightSchema } from './schemas/flight.schema.js';
import {
  SeatAssignment,
  SeatAssignmentSchema,
} from './schemas/seat-assignment.schema.js';

@Module({
  imports: [
    ReferenceDataModule,
    StorageModule,
    MongooseModule.forFeature([
      { name: Airline.name, schema: AirlineSchema },
      { name: Flight.name, schema: FlightSchema },
      { name: SeatAssignment.name, schema: SeatAssignmentSchema },
    ]),
  ],
  controllers: [FlightsController, AirlinesController, SeatSelectionController],
  providers: [
    AirlinesService,
    FlightsService,
    SeatInventory,
    SeatSelectionService,
    SeatableBookingRegistry,
  ],
  // SeatInventory is exported on purpose: flight-bookings calls hold/confirm/release
  // inside its own transaction (data-model 4.1, skill 3.4).
  // SeatableBookingRegistry: flight-bookings registers its SeatableBookingSource (FLT-28).
  exports: [
    FlightsService,
    SeatInventory,
    SeatableBookingRegistry,
    SeatSelectionService,
  ],
})
export class FlightsModule {}
