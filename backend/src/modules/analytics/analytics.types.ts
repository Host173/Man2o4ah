import type { Paginated } from '../../common/pagination/paginated.js';
import type { ProviderType } from '../accounts/schemas/user.schema.js';

/** Aggregated booking counts and gross revenue for one provider (`BON-01`). */
export interface AnalyticsProviderItem {
  providerType: ProviderType;
  providerId: string;
  confirmed: number;
  completed: number;
  cancelled: number;
  bookings: number;
  /** Gross revenue in integer minor units (confirmed + completed only). */
  revenueMinor: number;
}

/** Period-wide totals across all matching providers (`BON-01`). */
export interface AnalyticsSummary {
  from: string;
  to: string;
  currency: string;
  bookings: number;
  /** Gross revenue in integer minor units (confirmed + completed only). */
  revenueMinor: number;
}

/** Paginated provider analytics response with period summary (`BON-01`). */
export type PaginatedAnalyticsProviders = Paginated<AnalyticsProviderItem> & {
  summary: AnalyticsSummary;
};
