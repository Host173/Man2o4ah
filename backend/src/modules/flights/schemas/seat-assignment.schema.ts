import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

/**
 * One chosen seat: a passenger of a flight booking sits in `seatNumber` of
 * one cabin of one flight (FLT-28). The two unique indexes are the only
 * guard against double booking: one passenger per seat, and one seat per
 * passenger per flight.
 */
@Schema({ collection: 'flight_seat_assignments', timestamps: true })
export class SeatAssignment {
  /** → flights */
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  flightId!: Types.ObjectId;

  /** `_id` of the cabin inside that flight. */
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  cabinId!: Types.ObjectId;

  /** Row and letter, e.g. `12C`; the feature validates against the flight's derived seat map. */
  @Prop({ type: String, required: true, match: /^[1-9]\d{0,3}[A-Z]$/ })
  seatNumber!: string;

  /** → flight_bookings (by ID) */
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  bookingId!: Types.ObjectId;

  /** `_id` of the passenger inside that booking. */
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  passengerId!: Types.ObjectId;

  /** → users: the booking's owner. */
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  userId!: Types.ObjectId;
}

export type SeatAssignmentDocument = HydratedDocument<SeatAssignment>;
export const SeatAssignmentSchema =
  SchemaFactory.createForClass(SeatAssignment);
SeatAssignmentSchema.index(
  { flightId: 1, cabinId: 1, seatNumber: 1 },
  { unique: true },
);
SeatAssignmentSchema.index(
  { flightId: 1, bookingId: 1, passengerId: 1 },
  { unique: true },
);
SeatAssignmentSchema.index({ bookingId: 1 });
