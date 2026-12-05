import { z } from 'zod';
import type { Schemas } from '@/lib/api/types';

function amenitiesOf(text: string): string[] {
  return text
    .split('\n')
    .map((value) => value.trim())
    .filter(Boolean);
}

/** FE-34 / HTL-01: mirrors the profile DTO; country is derived by the backend. */
export const hotelProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter the hotel name.')
    .max(150, 'Use at most 150 characters.'),
  address: z
    .string()
    .trim()
    .min(1, 'Enter the hotel address.')
    .max(300, 'Use at most 300 characters.'),
  cityId: z.string().min(1, 'Choose a city.'),
  description: z.string().max(5000, 'Use at most 5000 characters.'),
  starRating: z.string().regex(/^[1-5]?$/, 'Choose a star rating from 1 to 5.'),
  amenities: z.string().superRefine((text, context) => {
    const values = amenitiesOf(text);
    if (values.some((value) => value.length > 50)) {
      context.addIssue({
        code: 'custom',
        message: 'Each amenity must be at most 50 characters.',
      });
    }
    if (new Set(values).size !== values.length) {
      context.addIssue({
        code: 'custom',
        message: 'Enter each amenity only once.',
      });
    }
  }),
});

export type HotelProfileValues = z.infer<typeof hotelProfileSchema>;

export function hotelProfileValues(
  hotel: Schemas['HotelProfileResponseDto'],
): HotelProfileValues {
  return {
    name: hotel.name,
    address: hotel.address,
    cityId: hotel.cityId,
    description: hotel.description ?? '',
    starRating: hotel.starRating?.toString() ?? '',
    amenities: hotel.amenities.join('\n'),
  };
}

export function hotelProfilePayload(
  values: HotelProfileValues,
): Schemas['UpdateHotelDto'] {
  return {
    name: values.name,
    address: values.address,
    cityId: values.cityId,
    description: values.description,
    ...(values.starRating ? { starRating: Number(values.starRating) } : {}),
    amenities: amenitiesOf(values.amenities),
  };
}
