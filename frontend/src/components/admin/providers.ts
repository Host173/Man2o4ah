import type { Schemas } from '@/lib/api/types';

export const PAGE_SIZE = 10;
export const MAX_QUERY_LENGTH = 100;

export type ProviderTypeFilter = 'airline' | 'hotel';
export type ProviderStatusFilter = 'active' | 'inactive';
export type AdminProvider = Schemas['AdminProviderResponseDto'];

export type ProvidersQuery = {
  type?: ProviderTypeFilter;
  status?: ProviderStatusFilter;
  q?: string;
  page: number;
};

const regionDisplayNames =
  typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

export function parseProvidersQuery(
  searchParams: Record<string, string | string[] | undefined>,
): ProvidersQuery {
  const rawType = searchParams.type;
  const type: ProviderTypeFilter | undefined =
    rawType === 'airline' || rawType === 'hotel' ? rawType : undefined;

  const rawStatus = searchParams.status;
  const status: ProviderStatusFilter | undefined =
    rawStatus === 'active' || rawStatus === 'inactive' ? rawStatus : undefined;

  const rawQ = searchParams.q;
  let q: string | undefined;
  if (typeof rawQ === 'string') {
    const trimmed = rawQ.trim();
    if (trimmed.length > 0) {
      q = Array.from(trimmed).slice(0, MAX_QUERY_LENGTH).join('');
    }
  }

  const rawPage = searchParams.page;
  let page = 1;
  if (typeof rawPage === 'string' && /^[1-9]\d*$/.test(rawPage)) {
    const parsed = Number(rawPage);
    if (Number.isSafeInteger(parsed)) {
      page = parsed;
    }
  }

  return { type, status, q, page };
}

export function providersHref({
  type,
  status,
  q,
  page,
}: Partial<ProvidersQuery>): string {
  const query = new URLSearchParams();
  if (type) query.set('type', type);
  if (status) query.set('status', status);
  if (q) query.set('q', q);
  if (page && page > 1) query.set('page', String(page));
  const qs = query.toString();
  return qs ? `/admin/providers?${qs}` : '/admin/providers';
}

export function providersApiPath({
  type,
  status,
  q,
  page,
}: ProvidersQuery): string {
  const query = new URLSearchParams();
  query.set('page', String(page));
  query.set('limit', String(PAGE_SIZE));
  if (type) query.set('type', type);
  if (status) query.set('status', status);
  if (q) query.set('q', q);
  return `/admin/providers?${query.toString()}`;
}

export function formatCountryName(countryCode?: string): string {
  if (!countryCode) return '—';
  const upper = countryCode.trim().toUpperCase();
  if (!upper) return '—';
  try {
    return regionDisplayNames?.of(upper) ?? upper;
  } catch {
    return upper;
  }
}

export function formatProviderLocation(provider: AdminProvider): string {
  if (provider.type === 'airline') {
    return provider.code ?? '—';
  }
  return formatCountryName(provider.countryCode);
}
