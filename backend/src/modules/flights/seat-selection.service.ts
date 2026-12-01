import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { PayloadOf } from '../../common/events/event-payloads.js';
import { Events } from '../../common/events/events.js';
import type {
  BookingSeatView,
  FlightSeatMapView,
  SelectSeatInput,
} from './flights.types.js';
import { SEATABLE_STATUSES } from './ports/seatable-booking.port.js';
import type { SeatableBooking } from './ports/seatable-booking.port.js';
import { SeatableBookingRegistry } from './ports/seatable-booking.registry.js';
import { Flight, FlightStatus } from './schemas/flight.schema.js';
import { SeatAssignment } from './schemas/seat-assignment.schema.js';
import {
  SEAT_LETTERS,
  hasSeatMap,
  isSeatOfCabin,
  seatNumbers,
} from './seat-map.js';

const DUPLICATE_KEY = 11000;

/**
 * Seat selection (FLT-28). The seat map comes from each cabin's size; a chosen
 * seat is one `SeatAssignment` document. Seat counters are not touched: a
 * booking's seats were already held by `SeatInventory`, and choosing a seat
 * only says which of them a passenger sits in.
 */
@Injectable()
export class SeatSelectionService {
  private readonly logger = new Logger(SeatSelectionService.name);

  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<Flight>,
    @InjectModel(SeatAssignment.name)
    private readonly assignments: Model<SeatAssignment>,
    private readonly registry: SeatableBookingRegistry,
  ) {}

  /** Every cabin's seats with whether each is free. 404 NOT_FOUND for an unknown flight. */
  async getSeatMap(flightId: string): Promise<FlightSeatMapView> {
    if (!Types.ObjectId.isValid(flightId)) throw flightNotFound();
    const flight = await this.flights
      .findById(flightId)
      .select({ cabins: 1 })
      .lean()
      .exec();
    if (!flight) throw flightNotFound();

    const taken = await this.assignments
      .find({ flightId: flight._id })
      .select({ cabinId: 1, seatNumber: 1 })
      .lean()
      .exec();
    const takenKeys = new Set(
      taken.map((seat) => `${seat.cabinId.toString()}:${seat.seatNumber}`),
    );

    return {
      flightId: flight._id.toString(),
      cabins: flight.cabins.map((cabin) => {
        const cabinId = (cabin as typeof cabin & { _id: Types.ObjectId })._id;
        return {
          cabinId: cabinId.toString(),
          cabinClass: cabin.cabinClass,
          seatsPerRow: SEAT_LETTERS[cabin.cabinClass].length,
          seatSelection: hasSeatMap(cabin.totalSeats),
          seats: seatNumbers(cabin.cabinClass, cabin.totalSeats).map(
            (seatNumber) => ({
              seatNumber,
              available: !takenKeys.has(`${cabinId.toString()}:${seatNumber}`),
            }),
          ),
        };
      }),
    };
  }

  /** The seats chosen so far on the user's booking. 404 NOT_FOUND if it isn't the user's. */
  async getBookingSeats(
    bookingId: string,
    userId: string,
  ): Promise<BookingSeatView[]> {
    await this.registry.get().getSeatable(bookingId, userId);
    return this.listSeats(bookingId);
  }

  /**
   * Chooses, changes or (with `seatNumber: null`) releases one passenger's seat
   * on one flight of the user's booking, and returns all of the booking's seats.
   *
   * - 404 NOT_FOUND: not the user's booking (ACC-11), or the flight is gone.
   * - 400 VALIDATION_FAILED: flight or passenger not in the booking, an infant,
   *   or a seat number that isn't in the booked cabin.
   * - 409 INVALID_STATUS_TRANSITION: ineligible/overdue booking, or the
   *   flight is no longer scheduled or has departed.
   * - 409 SEATS_UNAVAILABLE: another passenger already sits there.
   */
  async selectSeat(
    bookingId: string,
    userId: string,
    input: SelectSeatInput,
  ): Promise<BookingSeatView[]> {
    const booking = await this.registry.get().getSeatable(bookingId, userId);
    assertSeatable(booking);
    // A hex ObjectId may arrive in uppercase; stored IDs are lowercase.
    const flightId = input.flightId.toLowerCase();
    const passengerId = input.passengerId.toLowerCase();
    const segment = booking.segments.find((item) => item.flightId === flightId);
    if (!segment) {
      throw invalid('flightId', 'is not a flight of this booking');
    }
    const passenger = booking.passengers.find(
      (item) => item.id === passengerId,
    );
    if (!passenger) {
      throw invalid('passengerId', 'is not a passenger of this booking');
    }

    const key = {
      flightId: new Types.ObjectId(segment.flightId),
      bookingId: new Types.ObjectId(booking.id),
      passengerId: new Types.ObjectId(passenger.id),
    };
    if (input.seatNumber === null) {
      await this.assignments.deleteOne(key).exec();
      return this.listSeats(booking.id);
    }
    if (passenger.type === 'infant') {
      throw invalid('passengerId', 'infants take no seat');
    }

    const cabinId = new Types.ObjectId(segment.cabinId);
    await this.assertSeatOnScheduledFlight(
      key.flightId,
      cabinId,
      input.seatNumber,
    );
    await this.saveSeat(key, cabinId, input.seatNumber, userId);

    // Eligibility can change during the write; rejected seats must not remain.
    let eligible = false;
    try {
      const latest = await this.registry.get().getSeatable(bookingId, userId);
      await this.assertSeatOnScheduledFlight(
        key.flightId,
        cabinId,
        input.seatNumber,
      );
      assertSeatable(latest);
      eligible = true;
    } finally {
      if (!eligible) {
        await this.assignments.deleteOne(key).exec();
      }
    }
    return this.listSeats(booking.id);
  }

  /** Handles `flight-booking.expired`: the booking's seats become free. A listener must not throw. */
  @OnEvent(Events.FlightBookingExpired)
  async onBookingExpired(
    payload: PayloadOf<typeof Events.FlightBookingExpired>,
  ): Promise<void> {
    await this.releaseLogged(payload.bookingId);
  }

  /** Handles `flight-booking.cancelled`: the booking's seats become free. A listener must not throw. */
  @OnEvent(Events.FlightBookingCancelled)
  async onBookingCancelled(
    payload: PayloadOf<typeof Events.FlightBookingCancelled>,
  ): Promise<void> {
    await this.releaseLogged(payload.bookingId);
  }

  /** Frees every seat of the booking. Idempotent, so a repeated event is harmless. */
  async releaseBooking(bookingId: string): Promise<number> {
    if (!Types.ObjectId.isValid(bookingId)) return 0;
    const result = await this.assignments
      .deleteMany({ bookingId: new Types.ObjectId(bookingId) })
      .exec();
    return result.deletedCount;
  }

  private async releaseLogged(bookingId: string): Promise<void> {
    try {
      await this.releaseBooking(bookingId);
    } catch (error) {
      this.logger.error(
        `Could not release the seats of flight booking ${bookingId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async assertSeatOnScheduledFlight(
    flightId: Types.ObjectId,
    cabinId: Types.ObjectId,
    seatNumber: string,
  ): Promise<void> {
    const flight = await this.flights
      .findOne({ _id: flightId, 'cabins._id': cabinId })
      .select({ status: 1, departureAt: 1, 'cabins.$': 1 })
      .lean()
      .exec();
    const cabin = flight?.cabins[0];
    if (!flight || !cabin) throw flightNotFound();
    if (
      flight.status !== FlightStatus.SCHEDULED ||
      flight.departureAt.getTime() <= Date.now()
    ) {
      throw new ConflictException({
        code: ErrorCode.InvalidStatusTransition,
        message:
          'Seats can only be chosen on a scheduled flight before departure',
      });
    }
    if (!isSeatOfCabin(seatNumber, cabin.cabinClass, cabin.totalSeats)) {
      throw invalid('seatNumber', 'is not a seat of the booked cabin');
    }
  }

  /**
   * One upsert per passenger and flight, so changing a seat frees the old one in
   * the same write. The unique seat index turns a race for one seat into
   * exactly one winner.
   */
  private async saveSeat(
    key: {
      flightId: Types.ObjectId;
      bookingId: Types.ObjectId;
      passengerId: Types.ObjectId;
    },
    cabinId: Types.ObjectId,
    seatNumber: string,
    userId: string,
  ): Promise<void> {
    try {
      await this.assignments
        .updateOne(
          key,
          {
            $set: { cabinId, seatNumber },
            $setOnInsert: { userId: new Types.ObjectId(userId) },
          },
          { upsert: true, runValidators: true },
        )
        .exec();
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      if ('seatNumber' in (error.keyPattern ?? {})) {
        throw new ConflictException({
          code: ErrorCode.SeatsUnavailable,
          message: 'This seat is already taken',
        });
      }
      throw new ConflictException({
        code: ErrorCode.ConcurrentChange,
        message: 'This passenger’s seat was changed at the same time',
      });
    }
  }

  private async listSeats(bookingId: string): Promise<BookingSeatView[]> {
    const seats = await this.assignments
      .find({ bookingId: new Types.ObjectId(bookingId) })
      .sort({ flightId: 1, seatNumber: 1 })
      .lean()
      .exec();
    return seats.map((seat) => ({
      flightId: seat.flightId.toString(),
      cabinId: seat.cabinId.toString(),
      passengerId: seat.passengerId.toString(),
      seatNumber: seat.seatNumber,
    }));
  }
}

function assertSeatable(booking: SeatableBooking): void {
  if (!isSeatable(booking)) throw notSeatable();
}

function isSeatable(booking: SeatableBooking): boolean {
  return (
    SEATABLE_STATUSES.includes(booking.status) &&
    (booking.status !== 'pending_payment' ||
      booking.holdExpiresAt.getTime() > Date.now())
  );
}

function notSeatable(): ConflictException {
  return new ConflictException({
    code: ErrorCode.InvalidStatusTransition,
    message:
      'Seats can only be chosen on an unexpired pending or confirmed booking',
  });
}

function flightNotFound(): NotFoundException {
  return new NotFoundException({
    code: ErrorCode.NotFound,
    message: 'Flight not found',
  });
}

function invalid(field: string, message: string): BadRequestException {
  return new BadRequestException({
    code: ErrorCode.ValidationFailed,
    message: 'Invalid seat selection',
    details: [{ field, message }],
  });
}

function isDuplicateKey(
  error: unknown,
): error is { code: number; keyPattern?: Record<string, unknown> } {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === DUPLICATE_KEY
  );
}
