import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDefined,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  Validate,
  ValidatorConstraint,
} from 'class-validator';
import type { ValidatorConstraintInterface } from 'class-validator';
import { YYYY_MM_DD } from '../../../common/database/validators.js';
import { toDateOnly } from '../../../common/dates/date-only.js';
import { PaginationQueryDto } from '../../../common/pagination/pagination-query.dto.js';
import { ProviderType } from '../../accounts/schemas/user.schema.js';

@ValidatorConstraint({ name: 'isValidAnalyticsDateOnly', async: false })
class IsValidDateOnlyConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    try {
      toDateOnly(value);
      return true;
    } catch {
      return false;
    }
  }

  defaultMessage(): string {
    return '$property must be a valid calendar date in YYYY-MM-DD format';
  }
}

/** Query parameters for `GET /api/admin/analytics/providers` (`BON-01`). */
export class ProviderAnalyticsQueryDto extends PaginationQueryDto {
  @ApiProperty({
    type: String,
    format: 'date',
    example: '2026-11-01',
    description:
      'Inclusive start date (YYYY-MM-DD, UTC) applied to booking createdAt as defined by CTR-04',
  })
  @IsDefined()
  @IsString()
  @Matches(YYYY_MM_DD, {
    message: 'from must be a valid date in YYYY-MM-DD format',
  })
  @Validate(IsValidDateOnlyConstraint)
  from!: string;

  @ApiProperty({
    type: String,
    format: 'date',
    example: '2026-11-30',
    description:
      'Inclusive end date (YYYY-MM-DD, UTC, through 23:59:59.999Z) applied to booking createdAt as defined by CTR-04',
  })
  @IsDefined()
  @IsString()
  @Matches(YYYY_MM_DD, {
    message: 'to must be a valid date in YYYY-MM-DD format',
  })
  @Validate(IsValidDateOnlyConstraint)
  to!: string;

  @ApiPropertyOptional({
    enum: Object.values(ProviderType),
    example: ProviderType.AIRLINE,
    description: 'Optional provider type filter (airline or hotel)',
  })
  @IsOptional()
  @IsEnum(ProviderType)
  type?: ProviderType;
}
