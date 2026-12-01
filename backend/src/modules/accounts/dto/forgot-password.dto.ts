import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';

const trimAndLowercase = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Asks for a password reset link by email (ACC-07). */
export class ForgotPasswordDto {
  /** Lowercased like at registration, so the case the user types doesn't matter. */
  @ApiProperty({ example: 'aisha@example.com' })
  @Transform(trimAndLowercase)
  @IsEmail()
  email!: string;
}
