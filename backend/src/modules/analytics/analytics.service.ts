import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { addDays, toDateOnly } from '../../common/dates/date-only.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { getPlatformCurrency } from '../../common/money/platform-currency.js';
import { toPage } from '../../common/pagination/paginated.js';
import type { Paginated } from '../../common/pagination/paginated.js';
import { ProviderType } from '../accounts/schemas/user.schema.js';
import { MAX_ADMIN_BOOKINGS_DEPTH } from '../admin/dto/list-admin-bookings-query.dto.js';
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service.js';
import { HotelBookingsService } from '../hotel-bookings/hotel-bookings.service.js';
import type {
  AnalyticsProviderItem,
  PaginatedAnalyticsProviders,
} from './analytics.types.js';
import { ProviderAnalyticsQueryDto } from './dto/provider-analytics-query.dto.js';

export const ANALYTICS_CONTRACT_PAGE_SIZE = 50;

interface ContractBookingRow {
  providerId: string;
  status: string;
  totalMinor: number;
}

/**
 * BON-01: read-only provider bookings and gross revenue analytics over a
 * UTC `createdAt` date range, aggregated solely through the CTR-04 booking
 * contracts.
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

    const byProvider = new Map<string, AnalyticsProviderItem>();

    if (query.type === undefined || query.type === ProviderType.AIRLINE) {
      await this.scanProviderBookings(
        ProviderType.AIRLINE,
        (contractPage) =>
          this.flightBookingsService.listForAdmin({
            from: fromStart,
            to: toEnd,
            page: contractPage,
            limit: ANALYTICS_CONTRACT_PAGE_SIZE,
          }),
        byProvider,
      );
    }

    if (query.type === undefined || query.type === ProviderType.HOTEL) {
      await this.scanProviderBookings(
        ProviderType.HOTEL,
        (contractPage) =>
          this.hotelBookingsService.listForAdmin({
            from: fromStart,
            to: toEnd,
            page: contractPage,
            limit: ANALYTICS_CONTRACT_PAGE_SIZE,
          }),
        byProvider,
      );
    }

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

  private async scanProviderBookings<T extends ContractBookingRow>(
    providerType: ProviderType,
    fetchPage: (page: number) => Promise<Paginated<T>>,
    byProvider: Map<string, AnalyticsProviderItem>,
  ): Promise<void> {
    const firstPage = await fetchPage(1);
    if (firstPage.total > MAX_ADMIN_BOOKINGS_DEPTH) {
      throw this.periodTooLarge();
    }

    let scanned = firstPage.items.length;
    if (scanned > MAX_ADMIN_BOOKINGS_DEPTH) {
      throw this.periodTooLarge();
    }
    this.accumulate(providerType, firstPage.items, byProvider);

    for (let current = 2; current <= firstPage.totalPages; current += 1) {
      const nextPage = await fetchPage(current);
      scanned += nextPage.items.length;
      if (scanned > MAX_ADMIN_BOOKINGS_DEPTH) {
        throw this.periodTooLarge();
      }
      this.accumulate(providerType, nextPage.items, byProvider);
    }
  }

  private accumulate(
    providerType: ProviderType,
    rows: ContractBookingRow[],
    byProvider: Map<string, AnalyticsProviderItem>,
  ): void {
    for (const row of rows) {
      if (
        row.status !== 'confirmed' &&
        row.status !== 'completed' &&
        row.status !== 'cancelled'
      ) {
        continue;
      }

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

      entry.bookings += 1;
      if (row.status === 'confirmed') {
        entry.confirmed += 1;
        entry.revenueMinor += row.totalMinor;
      } else if (row.status === 'completed') {
        entry.completed += 1;
        entry.revenueMinor += row.totalMinor;
      } else {
        entry.cancelled += 1;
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

  private periodTooLarge(): BadRequestException {
    return new BadRequestException({
      code: ErrorCode.ValidationFailed,
      message: 'Validation failed',
      details: [
        {
          field: 'from',
          message: `Selected period exceeds ${MAX_ADMIN_BOOKINGS_DEPTH} bookings per provider type; narrow the from/to period`,
        },
      ],
    });
  }
}
