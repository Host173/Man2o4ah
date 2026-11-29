import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { addDays, toDateOnly } from '../../common/dates/date-only.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { getPlatformCurrency } from '../../common/money/platform-currency.js';
import { toPage } from '../../common/pagination/paginated.js';
import { ProviderType } from '../accounts/schemas/user.schema.js';
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service.js';
import { HotelBookingsService } from '../hotel-bookings/hotel-bookings.service.js';
import type {
  AnalyticsProviderItem,
  PaginatedAnalyticsProviders,
} from './analytics.types.js';
import { ProviderAnalyticsQueryDto } from './dto/provider-analytics-query.dto.js';

const ANALYTICS_STATUSES = ['confirmed', 'completed', 'cancelled'] as const;

interface SummaryRow {
  providerId: string;
  status: 'confirmed' | 'completed' | 'cancelled';
  count: number;
  totalMinor: number;
}

/**
 * BON-01: read-only provider bookings and gross revenue analytics over a
 * UTC `createdAt` date range, aggregated in one consistent query per provider
 * type through the CTR-04 booking contracts.
 */
@Injectable()
export class AnalyticsService {
  constructor(
    private readonly flightBookingsService: FlightBookingsService,
    private readonly hotelBookingsService: HotelBookingsService,
    private readonly config: ConfigService,
  ) {}

  async getProviderAnalytics(
    query: ProviderAnalyticsQueryDto,
  ): Promise<PaginatedAnalyticsProviders> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const fromStart = this.parseDate(query.from, 'from');
    const toStart = this.parseDate(query.to, 'to');
    if (fromStart.getTime() > toStart.getTime()) {
      throw new BadRequestException({
        code: ErrorCode.ValidationFailed,
        message: 'Validation failed',
        details: [{ field: 'from', message: 'from must not be after to' }],
      });
    }

    // End date covers the full UTC calendar day through 23:59:59.999Z.
    const toEnd = new Date(addDays(toStart, 1).getTime() - 1);

    const [flightRows, hotelRows] = await Promise.all([
      query.type === undefined || query.type === ProviderType.AIRLINE
        ? this.flightBookingsService.summarizeByProvider({
            statuses: ANALYTICS_STATUSES,
            from: fromStart,
            to: toEnd,
          })
        : Promise.resolve([]),
      query.type === undefined || query.type === ProviderType.HOTEL
        ? this.hotelBookingsService.summarizeByProvider({
            statuses: ANALYTICS_STATUSES,
            from: fromStart,
            to: toEnd,
          })
        : Promise.resolve([]),
    ]);

    const byProvider = new Map<string, AnalyticsProviderItem>();
    this.accumulate(
      ProviderType.AIRLINE,
      flightRows as SummaryRow[],
      byProvider,
    );
    this.accumulate(ProviderType.HOTEL, hotelRows as SummaryRow[], byProvider);

    const sorted = [...byProvider.values()].sort((a, b) => {
      if (b.revenueMinor !== a.revenueMinor) {
        return b.revenueMinor - a.revenueMinor;
      }
      if (b.bookings !== a.bookings) {
        return b.bookings - a.bookings;
      }
      if (a.providerId < b.providerId) return -1;
      if (a.providerId > b.providerId) return 1;
      if (a.providerType < b.providerType) return -1;
      if (a.providerType > b.providerType) return 1;
      return 0;
    });

    let totalBookings = 0;
    let totalRevenueMinor = 0;
    for (const item of sorted) {
      totalBookings += item.bookings;
      totalRevenueMinor += item.revenueMinor;
    }

    const start = (page - 1) * limit;
    const paged = toPage(
      sorted.slice(start, start + limit),
      sorted.length,
      page,
      limit,
    );

    const currency =
      this.config.get<string>('PLATFORM_CURRENCY') ?? getPlatformCurrency();

    return {
      ...paged,
      summary: {
        from: query.from,
        to: query.to,
        currency,
        bookings: totalBookings,
        revenueMinor: totalRevenueMinor,
      },
    };
  }

  private accumulate(
    providerType: ProviderType,
    rows: SummaryRow[],
    byProvider: Map<string, AnalyticsProviderItem>,
  ): void {
    for (const row of rows) {
      const key = `${providerType}:${row.providerId}`;
      let entry = byProvider.get(key);
      if (!entry) {
        entry = {
          providerType,
          providerId: row.providerId,
          confirmed: 0,
          completed: 0,
          cancelled: 0,
          bookings: 0,
          revenueMinor: 0,
        };
        byProvider.set(key, entry);
      }

      entry.bookings += row.count;
      if (row.status === 'confirmed') {
        entry.confirmed += row.count;
        entry.revenueMinor += row.totalMinor;
      } else if (row.status === 'completed') {
        entry.completed += row.count;
        entry.revenueMinor += row.totalMinor;
      } else {
        entry.cancelled += row.count;
      }
    }
  }

  private parseDate(value: string, field: 'from' | 'to'): Date {
    try {
      return toDateOnly(value);
    } catch {
      throw new BadRequestException({
        code: ErrorCode.ValidationFailed,
        message: 'Validation failed',
        details: [
          {
            field,
            message: `${field} must be a valid calendar date in YYYY-MM-DD format`,
          },
        ],
      });
    }
  }
}
