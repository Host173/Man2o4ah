import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  NewProviderForm,
  type CityOption,
} from '@/components/admin/new-provider-form';
import { serverFetch } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth';

const regionDisplayNames =
  typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

function formatCountryName(countryCode?: string): string {
  if (!countryCode) return '—';
  const upper = countryCode.trim().toUpperCase();
  if (!upper) return '—';
  try {
    return regionDisplayNames?.of(upper) ?? upper;
  } catch {
    return upper;
  }
}

export const metadata: Metadata = {
  title: 'New provider | Voyara',
  robots: { index: false, follow: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

const CITIES_PAGE_LIMIT = 50;

async function loadCityOptions(): Promise<CityOption[]> {
  const cities: CityOption[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await serverFetch<Schemas['PaginatedCitiesResponseDto']>(
      `/cities?page=${page}&limit=${CITIES_PAGE_LIMIT}`,
    );
    for (const city of result.items) {
      cities.push({
        id: city._id,
        label: `${city.name} (${formatCountryName(city.countryCode)})`,
      });
    }
    if (result.items.length === 0) break;
    totalPages = result.totalPages;
    page += 1;
  } while (page <= totalPages);

  return cities;
}

export default async function NewProviderPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole('admin');
  const query = await searchParams;
  const rawType = query.type;

  if (rawType !== 'airline' && rawType !== 'hotel') {
    redirect('/admin/providers/new?type=airline');
  }

  if (rawType === 'hotel') {
    const cities = await loadCityOptions();
    return <NewProviderForm key="hotel" type="hotel" cities={cities} />;
  }

  return <NewProviderForm key="airline" type="airline" />;
}
