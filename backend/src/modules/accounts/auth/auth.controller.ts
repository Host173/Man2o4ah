import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ChangePasswordDto } from '../dto/change-password.dto.js';
import { ForgotPasswordDto } from '../dto/forgot-password.dto.js';
import { LoginDto } from '../dto/login.dto.js';
import { AuthUserResponseDto, MeDto } from '../dto/me.response.dto.js';
import { RegisterDto } from '../dto/register.dto.js';
import { ResetPasswordDto } from '../dto/reset-password.dto.js';
import {
  ResendVerificationDto,
  VerifyEmailQueryDto,
} from '../dto/email-verification.dto.js';
import { EmailVerificationService } from './email-verification.service.js';
import {
  clearAuthCookies,
  readRefreshCookie,
  setAccessCookie,
  setAuthCookies,
} from './auth-cookies.js';
import { AuthService } from './auth.service.js';
import type { AuthUser } from './auth.types.js';
import { CurrentUser, Public } from './decorators.js';
import { PasswordResetService } from './password-reset.service.js';
import { RefreshAuthCookiesInterceptor } from './refresh-auth-cookies.interceptor.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
    private readonly verification: EmailVerificationService,
  ) {}

  @Public()
  @Get('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'ACC-02 Verify an email',
    description:
      'Single-use link, valid for 24 hours. Does not log in or change existing sessions.',
  })
  @ApiNoContentResponse({
    description: 'Email verified; booking is now allowed.',
  })
  @ApiBadRequestResponse({
    description:
      'INVALID_VERIFICATION_LINK: expired, replaced, used or invalid link; VALIDATION_FAILED: malformed token.',
  })
  verifyEmail(@Query() query: VerifyEmailQueryDto): Promise<void> {
    return this.verification.verify(query.token);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'ACC-02 Resend email verification',
    description:
      'Replaces earlier links. Always 204 for a valid email, including unknown and already verified accounts.',
  })
  @ApiNoContentResponse({
    description: 'Verification requested, if the account requires it.',
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED: invalid email.' })
  resendVerification(@Body() dto: ResendVerificationDto): Promise<void> {
    return this.verification.resend(dto.email);
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'ACC-01 Register a guest account',
    description:
      'Always creates a registered user: admins are seeded and moderators are created by an admin, never self-registered (ACC-18). The backend validates every field and answers 400 VALIDATION_FAILED with one message per invalid field in details (GEN-02, GEN-13). Passwords are stored only as salted hashes (GEN-13).',
  })
  @ApiCreatedResponse({
    type: AuthUserResponseDto,
    description:
      'Account created. The user is not logged in. ACC-02: verification email queued; verify before booking.',
  })
  @ApiBadRequestResponse({
    description:
      'VALIDATION_FAILED: invalid email or name, password breaks the rule, or consent not given',
  })
  @ApiConflictResponse({ description: 'EMAIL_TAKEN: email already registered' })
  async register(@Body() dto: RegisterDto): Promise<AuthUserResponseDto> {
    return { user: await this.auth.register(dto) };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'ACC-04, ACC-05 Log in',
    description:
      'Sets the httpOnly access_token and refresh_token cookies (ACC-19); tokens are never in the body. Swagger UI keeps the cookie for later calls. Five wrong passwords in a row lock the account for 15 minutes (ACC-05); a successful login resets the count. Admin accounts are seeded, not self-registered (ACC-18).',
  })
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiBadRequestResponse({
    description: 'VALIDATION_FAILED: email or password missing or malformed',
  })
  @ApiUnauthorizedResponse({
    description:
      'INVALID_CREDENTIALS: invalid email or password. ACCOUNT_LOCKED: 5 failed attempts in a row; the message says how many minutes are left',
  })
  @ApiForbiddenResponse({ description: 'ACCOUNT_SUSPENDED: account suspended' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthUserResponseDto> {
    const { user, accessToken, refreshToken } = await this.auth.login(dto);
    setAuthCookies(res, { accessToken, refreshToken }, user.role);
    return { user };
  }

  @Public()
  @Post('refresh')
  @UseInterceptors(RefreshAuthCookiesInterceptor)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'ACC-06 Refresh the access token',
    description:
      'Uses the httpOnly refresh_token cookie and sets a new access_token cookie (ACC-19). The refresh token is not rotated. A dead session clears both cookies.',
  })
  @ApiNoContentResponse({ description: 'New access_token cookie set.' })
  @ApiUnauthorizedResponse({
    description:
      'SESSION_EXPIRED: no, unknown, revoked, idle-expired or absolute-expired refresh token; both cookies are cleared (log in again)',
  })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const accessToken = await this.auth.refresh(readRefreshCookie(req));
    setAccessCookie(res, accessToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'ACC-06 Log out',
    description:
      "Idempotently deletes this device's session using its access cookie or, if that cannot authenticate, its refresh cookie. Clears both cookies even when credentials are missing or expired.",
  })
  @ApiNoContentResponse({ description: 'Logged out; both cookies cleared.' })
  async logout(
    @CurrentUser() user: AuthUser | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(user?.sid, readRefreshCookie(req));
    clearAuthCookies(res);
  }

  @Get('me')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'ACC-19 Current user' })
  @ApiOkResponse({ type: MeDto })
  @ApiUnauthorizedResponse({
    description:
      'NOT_AUTHENTICATED (no cookie), TOKEN_EXPIRED (refresh, then retry) or SESSION_EXPIRED (log in again)',
  })
  me(@CurrentUser() user: AuthUser): Promise<MeDto> {
    return this.auth.me(user.id);
  }

  @Patch('change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'ACC-08 Change password',
    description:
      'Also the forced change after a temporary password (ACC-07a): clears mustChangePassword. Revokes every session and clears both authentication cookies; log in again with the new password.',
  })
  @ApiNoContentResponse({ description: 'Password changed.' })
  @ApiBadRequestResponse({
    description:
      'VALIDATION_FAILED: current password wrong or missing, or the new password breaks the rule',
  })
  @ApiUnauthorizedResponse({
    description:
      'NOT_AUTHENTICATED, TOKEN_EXPIRED (refresh, then retry) or SESSION_EXPIRED',
  })
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.changePassword(user.id, dto);
    clearAuthCookies(res);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'ACC-07 Request a password reset link (bonus)',
    description:
      'Accepts the request without waiting for account lookup, token persistence or email delivery. Active accounts receive a single-use link valid for 30 minutes; a newer request replaces the older link. Always 204 for a valid email. In-process failures are logged privately; delivery is not guaranteed and users can request again. Email uses the GEN-01-B SMTP settings (the test inbox outside production); when SMTP is disabled, nothing is sent.',
  })
  @ApiNoContentResponse({
    description:
      'Request accepted. A link is emailed only if an active account has this email.',
  })
  @ApiBadRequestResponse({
    description: 'VALIDATION_FAILED: email missing or malformed',
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<void> {
    await this.passwordReset.requestReset(dto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'ACC-07 Set a new password from a reset link (bonus)',
    description:
      'Uses the token from the emailed link. Stores the new password, clears a forced change and a lockout, revokes every session and clears both authentication cookies; log in again with the new password.',
  })
  @ApiNoContentResponse({ description: 'Password reset.' })
  @ApiBadRequestResponse({
    description:
      'VALIDATION_FAILED: on token when the link is unknown, expired (30 minutes), already used or replaced by a newer request; on newPassword when it breaks the password rule',
  })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.passwordReset.resetPassword(dto.token, dto.newPassword);
    clearAuthCookies(res);
  }
}
