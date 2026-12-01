import type { FavouriteTargetType } from './schemas/favourite.schema.js';

/** Public hotel summary exposed inside a favourite item (`BON-02`). */
export interface FavouriteHotelSummary {
  name: string;
  cityId: string;
  countryCode: string;
}

/** Public itinerary summary exposed inside a favourite item (`BON-02`). */
export interface FavouriteItinerarySummary {
  title: string;
  authorName: string | null;
  dayCount: number;
}

export type FavouriteSummary =
  FavouriteHotelSummary | FavouriteItinerarySummary;

/** One saved favourite item returned by `POST /api/favourites` and `GET /api/favourites` (`BON-02`). */
export interface FavouriteItemView {
  _id: string;
  targetType: FavouriteTargetType;
  targetId: string;
  savedAt: Date;
  available: boolean;
  summary: FavouriteSummary | null;
}
