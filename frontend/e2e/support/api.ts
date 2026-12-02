import { expect, type APIRequestContext } from '@playwright/test';
import type { Schemas } from '../../src/lib/api/types';

export class TestApi {
  constructor(private readonly request: APIRequestContext) {}

  async createFlight(input: Schemas['CreateFlightDto']) {
    return this.post<Schemas['FlightResponseDto']>('/flights', input);
  }

  async addCabin(flightId: string, input: Schemas['AddFlightCabinDto']) {
    return this.post<Schemas['FlightResponseDto']>(
      `/flights/${flightId}/cabins`,
      input,
    );
  }

  async createRoom(hotelId: string, input: Schemas['CreateRoomDto']) {
    return this.post<Schemas['RoomResponseDto']>(
      `/hotels/${hotelId}/rooms`,
      input,
    );
  }

  async setAvailability(
    hotelId: string,
    roomId: string,
    ranges: Schemas['RoomAvailabilityDto'][],
  ) {
    const response = await this.request.patch(
      `/api/hotels/${hotelId}/rooms/${roomId}/availability`,
      {
        data: { op: 'SET_RANGES', ranges },
      },
    );
    expect(response.ok(), await response.text()).toBeTruthy();
  }

  async holdFlight(input: Schemas['FlightQuoteRequestDto']) {
    return this.post<Schemas['FlightHoldResponseDto']>(
      '/flight-bookings/hold',
      input,
    );
  }

  async holdHotel(input: Schemas['HotelHoldRequestDto']) {
    return this.post<Schemas['HotelHoldResponseDto']>('/hotel-bookings', input);
  }

  async createPost(input: Schemas['CreatePostDto']) {
    return this.post<Schemas['PostResponseDto']>('/posts', input);
  }

  async createItinerary(input: Schemas['CreateItineraryDto']) {
    return this.post<Schemas['ItineraryResponseDto']>('/itineraries', input);
  }

  async paymentOutcome(intentId: string, outcome: 'succeeded' | 'failed') {
    return this.post<{ received: true }>(
      `/__test/payments/${encodeURIComponent(intentId)}/${outcome}`,
    );
  }

  private async post<T>(path: string, data?: unknown): Promise<T> {
    const response = await this.request.post(`/api${path}`, { data });
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return response.json() as Promise<T>;
  }
}
