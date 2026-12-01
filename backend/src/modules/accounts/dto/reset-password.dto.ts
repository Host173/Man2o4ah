import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULE,
  PASSWORD_RULE_MESSAGE,
} from '../auth/password-rule.js';

/** Sets a new password with the token from a reset link (ACC-07). */
export class ResetPasswordDto {
  /** The `token` query parameter of the emailed link. */
  @ApiProperty({
    example: 'q3Jx0dB5yR8lW2nT6vZ1kM4pS7uC9eG0hI3jK5lN8oQ',
    description: 'The token from the reset link',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  token!: string;

  @ApiProperty({
    example: 'journey2027',
    description:
      '8 to 72 characters, including at least one letter and one digit.',
    minLength: PASSWORD_MIN_LENGTH,
    maxLength: PASSWORD_MAX_LENGTH,
  })
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_RULE_MESSAGE })
  newPassword!: string;
}
