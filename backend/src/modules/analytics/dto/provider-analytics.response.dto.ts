import { ApiProperty } from '@nestjs/swagger';
import { ProviderType } from '../../accounts/schemas/user.schema.js';
import type {
  AnalyticsProviderItem,
  AnalyticsSummary,
  PaginatedAnalyticsProviders,
} from '../analytics.types.js';

/** Swagger response model for one provider row in `GET /api/admin/analytics/providers` (`BON-01`). */
export class AnalyticsProviderItemResponseDto implements AnalyticsProviderItem {
  @ApiProperty({
    enum: Object.values(ProviderType),
    example: ProviderType.AIRLINE,
  })
  providerType!: ProviderType;

  @ApiProperty({ example: '6736f0b2c5a1b2c3d4e5f601' })
  providerId!: string;

  @ApiProperty({ example: 12 })
  confirmed!: number;

  @ApiProperty({ example: 30 })
  completed!: number;

  @ApiProperty({ example: 3 })
  cancelled!: number;

  @ApiProperty({
    example: 45,
    description:
      'Sum of confirmed, completed, and cancelled bookings (pending_payment and expired are excluded)',
  })
  bookings!: number;

  @ApiProperty({
    example: 1450000,
    description:
      'Gross revenue in integer minor units summed over confirmed and completed bookings only (cancelled adds 0; CTR-04 does not expose refunds)',
  })
  revenueMinor!: number;
}

/** Swagger response model for the period-wide summary (`BON-01`). */
export class AnalyticsSummaryResponseDto implements AnalyticsSummary {
  @ApiProperty({ example: '2026-11-01' })
  from!: string;

  @ApiProperty({ example: '2026-11-30' })
  to!: string;

  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({
    example: 45,
    description:
      'Total confirmed, completed, and cancelled bookings across all providers in the period',
  })
  bookings!: number;

  @ApiProperty({
    example: 1450000,
    description:
      'Total gross revenue in integer minor units across all providers in the period (confirmed and completed only)',
  })
  revenueMinor!: number;
}

/** Swagger response model for `GET /api/admin/analytics/providers` (`BON-01`). */
export class PaginatedProviderAnalyticsResponseDto implements PaginatedAnalyticsProviders {
  @ApiProperty({ type: [AnalyticsProviderItemResponseDto] })
  items!: AnalyticsProviderItemResponseDto[];

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 1 })
  total!: number;

  @ApiProperty({ example: 1 })
  totalPages!: number;

  @ApiProperty({ type: AnalyticsSummaryResponseDto })
  summary!: AnalyticsSummaryResponseDto;
}
