import { NotFoundException } from '@nestjs/common';
import { ItineraryBookingRegistry } from './itinerary-booking.registry.js';
import { FlightItineraryBooking } from '../../flight-bookings/flight-itinerary-booking.js';
import { FlightPayableBooking } from '../../flight-bookings/flight-payable-booking.js';
import { HotelItineraryBooking } from '../../hotel-bookings/hotel-itinerary-booking.js';
import { HotelPayableBooking } from '../../hotel-bookings/hotel-payable-booking.js';
import { ErrorCode } from '../../../common/errors/error-codes.js';
import { Test } from '@nestjs/testing';

describe('Itinerary booking sources (ITN-27)', () => {
  const bookingId = '6736f0b2c5a1b2c3d4e5f601';
  const userId = '6736f0b2c5a1b2c3d4e5f602';

  it('registers flight and hotel adapters and exposes only status and persisted price', async () => {
    const flightRead = vi.fn().mockResolvedValue({
      status: 'confirmed',
      amountMinor: 12345,
      currency: 'USD',
      holdExpiresAt: new Date(),
    });
    const hotelRead = vi.fn().mockResolvedValue({
      status: 'completed',
      amountMinor: 20000,
      currency: 'USD',
      holdExpiresAt: new Date(),
    });
    const moduleRef = await Test.createTestingModule({
      providers: [
        ItineraryBookingRegistry,
        FlightItineraryBooking,
        HotelItineraryBooking,
        { provide: FlightPayableBooking, useValue: { getPayable: flightRead } },
        { provide: HotelPayableBooking, useValue: { getPayable: hotelRead } },
      ],
    }).compile();
    const registry = moduleRef.get(ItineraryBookingRegistry);
    const flightSource = moduleRef.get(FlightItineraryBooking);
    const hotelSource = moduleRef.get(HotelItineraryBooking);
    flightSource.onModuleInit();
    hotelSource.onModuleInit();
    expect(await registry.get('flight').getBooking(bookingId, userId)).toEqual({
      status: 'confirmed',
      amountMinor: 12345,
      currency: 'USD',
    });
    expect(await registry.get('hotel').getBooking(bookingId, userId)).toEqual({
      status: 'completed',
      amountMinor: 20000,
      currency: 'USD',
    });
    expect(flightRead).toHaveBeenCalledWith(bookingId, userId);
    expect(hotelRead).toHaveBeenCalledWith(bookingId, userId);
    const notFound = new NotFoundException({
      code: ErrorCode.NotFound,
      message: 'Booking not found',
    });
    flightRead.mockRejectedValue(notFound);
    hotelRead.mockRejectedValue(notFound);
    await expect(flightSource.getBooking(bookingId, userId)).rejects.toBe(
      notFound,
    );
    await expect(hotelSource.getBooking(bookingId, userId)).rejects.toBe(
      notFound,
    );
    expect(() => registry.register(flightSource)).toThrow(/already registered/);
    expect(() => new ItineraryBookingRegistry().get('flight')).toThrow(
      /No itinerary booking source/,
    );
    await moduleRef.close();
  });
});
