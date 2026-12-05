import 'server-only';
import { serverFetch } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';

/** FE-34: include every city, not just the first API page, in the reference-data selector. */
export async function loadProfileCities(): Promise<
  Schemas['CityResponseDto'][]
> {
  const first = await serverFetch<Schemas['PaginatedCitiesResponseDto']>(
    '/cities?page=1&limit=50',
  );
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) =>
      serverFetch<Schemas['PaginatedCitiesResponseDto']>(
        `/cities?page=${index + 2}&limit=50`,
      ),
    ),
  );
  return [...first.items, ...rest.flatMap((page) => page.items)];
}
