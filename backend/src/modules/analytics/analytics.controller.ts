import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Role } from '../accounts/auth/auth.types.js';
import { Roles } from '../accounts/auth/decorators.js';
import { AnalyticsService } from './analytics.service.js';
import type { PaginatedAnalyticsProviders } from './analytics.types.js';
import { ProviderAnalyticsQueryDto } from './dto/provider-analytics-query.dto.js';
import { PaginatedProviderAnalyticsResponseDto } from './dto/provider-analytics.response.dto.js';

@ApiTags('admin')
@ApiCookieAuth()
@Roles(Role.ADMIN)
@Controller('admin/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('providers')
  @ApiOperation({
    summary:
      'BON-01 Provider bookings and gross revenue analytics over a selected period',
    description:
      'Aggregates confirmed, completed, and cancelled bookings per provider over the inclusive UTC YYYY-MM-DD range (from..to) applied to booking createdAt (CTR-04). pending_payment and expired bookings are excluded. Revenue is gross revenue in integer minor units over confirmed and completed bookings only (cancelled adds 0; refunds are not exposed by CTR-04).',
  })
  @ApiOkResponse({ type: PaginatedProviderAnalyticsResponseDto })
  @ApiBadRequestResponse({
    description:
      'Invalid date range, type, pagination query, or period exceeds 10,000 bookings per provider type',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  getProviderAnalytics(
    @Query() query: ProviderAnalyticsQueryDto,
  ): Promise<PaginatedAnalyticsProviders> {
    return this.analyticsService.getProviderAnalytics(query);
  }
}
