import { z } from 'zod';

export const AIRLINE_NAME_MAX = 100;
export const HOTEL_NAME_MAX = 150;
export const HOTEL_ADDRESS_MAX = 300;
export const AIRLINE_CODE_RE = /^[A-Z0-9]{2,3}$/;

export function codePointLength(value: string): number {
  return Array.from(value).length;
}

export const createAirlineSchema = z.object({
  name: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => codePointLength(val) >= 1, {
      message: 'Airline name is required.',
    })
    .refine((val) => codePointLength(val) <= AIRLINE_NAME_MAX, {
      message: `Airline name must be ${AIRLINE_NAME_MAX} characters or fewer.`,
    }),
  code: z
    .string()
    .transform((val) => val.trim().toUpperCase())
    .refine((val) => AIRLINE_CODE_RE.test(val), {
      message: 'Airline code must be 2 or 3 letters or numbers (A–Z, 0–9).',
    }),
});

export type CreateAirlineFormValues = z.infer<typeof createAirlineSchema>;

export const createHotelSchema = z.object({
  name: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => codePointLength(val) >= 1, {
      message: 'Hotel name is required.',
    })
    .refine((val) => codePointLength(val) <= HOTEL_NAME_MAX, {
      message: `Hotel name must be ${HOTEL_NAME_MAX} characters or fewer.`,
    }),
  address: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => codePointLength(val) >= 1, {
      message: 'Address is required.',
    })
    .refine((val) => codePointLength(val) <= HOTEL_ADDRESS_MAX, {
      message: `Address must be ${HOTEL_ADDRESS_MAX} characters or fewer.`,
    }),
  cityId: z.string().min(1, 'Select a city.'),
  starRating: z.enum(['', '1', '2', '3', '4', '5']),
});

export type CreateHotelFormValues = z.infer<typeof createHotelSchema>;
