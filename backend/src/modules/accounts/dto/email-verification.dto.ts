import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { VERIFICATION_TOKEN_PATTERN } from '../auth/email-verification.service.js';

export class VerifyEmailQueryDto {
  @ApiProperty({
    description: 'The single-use token from the verification email',
  })
  @IsString()
  @Matches(VERIFICATION_TOKEN_PATTERN)
  token!: string;
}

export class ResendVerificationDto {
  @ApiProperty({ example: 'traveler@example.test' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
}
