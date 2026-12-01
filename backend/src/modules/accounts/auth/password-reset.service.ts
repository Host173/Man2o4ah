import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcrypt';
import type { Connection, Model } from 'mongoose';
import { ErrorCode } from '../../../common/errors/error-codes.js';
import { SmtpMailer } from '../../notifications/smtp-mailer.js';
import { PasswordResetToken } from '../schemas/password-reset-token.schema.js';
import { Session } from '../schemas/session.schema.js';
import { User, UserStatus } from '../schemas/user.schema.js';
import {
  BCRYPT_ROUNDS,
  PASSWORD_RESET_TOKEN_BYTES,
  PASSWORD_RESET_TTL_MS,
} from './auth.constants.js';

/** SHA-256 of a reset token, the only form `password_reset_tokens` stores. */
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** When a link requested at `now` stops working: 30 minutes later (ACC-07). */
export function passwordResetExpiresAt(now: number): Date {
  return new Date(now + PASSWORD_RESET_TTL_MS);
}

/**
 * One answer for an unknown, expired, used or replaced link: the frontend
 * shows the same "request a new link" message for all of them (FE-53), and
 * the answer doesn't say which case it was.
 */
function invalidResetLink() {
  const message =
    'This reset link is invalid or has expired. Request a new link.';
  return new BadRequestException({
    code: ErrorCode.ValidationFailed,
    message,
    details: [{ field: 'token', message }],
  });
}

/**
 * ACC-07 "forgot password": a 30-minute, single-use link by email. Internal
 * to accounts (used by `AuthController`).
 */
@Injectable()
export class PasswordResetService implements OnModuleDestroy {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly pending = new Map<string, Promise<void>>();

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Session.name) private readonly sessionModel: Model<Session>,
    @InjectModel(PasswordResetToken.name)
    private readonly tokenModel: Model<PasswordResetToken>,
    private readonly mailer: SmtpMailer,
    private readonly config: ConfigService,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  /**
   * Emails an active account a link to `<FRONTEND_URL>/reset-password?token=…`.
   * An unknown email, or a suspended or deactivated account, gets nothing, and
   * acknowledgement does not wait for account lookup, persistence or SMTP. A newer
   * request replaces the older token (one per account, overwritten in a single
   * upsert), so the older link stops working.
   *
   * Accepted work runs in-process, in order per email so an earlier task cannot
   * overwrite a newer link, without durable retries. Failures are logged
   * without addresses, tokens or raw infrastructure errors; users can retry.
   * This removes account-dependent I/O from the acknowledgement, not all
   * possible timing differences.
   */
  requestReset(email: string): Promise<void> {
    const expiresAt = passwordResetExpiresAt(Date.now());
    const previous = this.pending.get(email) ?? Promise.resolve();
    const task = previous
      .then(() => this.deliverReset(email, expiresAt))
      .catch(() => {
        this.logger.warn('A password reset request could not be completed.');
      })
      .finally(() => {
        if (this.pending.get(email) === task) this.pending.delete(email);
      });
    this.pending.set(email, task);
    return Promise.resolve();
  }

  /** Finish accepted in-process work before the application's models close. */
  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.pending.values());
  }

  private async deliverReset(email: string, expiresAt: Date): Promise<void> {
    const user = await this.userModel
      .findOne({ email, status: UserStatus.ACTIVE })
      .select('_id email')
      .lean();
    if (!user) return;

    const token = randomBytes(PASSWORD_RESET_TOKEN_BYTES).toString('base64url');
    const tokenHash = hashResetToken(token);
    await this.tokenModel.updateOne(
      { userId: user._id },
      { $set: { tokenHash, expiresAt } },
      { upsert: true },
    );

    await this.mailer.send({
      deliveryKey: `password-reset:${tokenHash}`,
      to: user.email,
      subject: 'Reset your password',
      text: this.emailText(token),
    });
  }

  /**
   * Sets a new password with a link's token. The token must exist and be less
   * than 30 minutes old, and the account must still be active; otherwise
   * 400 VALIDATION_FAILED on `token`. The DTO has already applied the password
   * rule. In one transaction: delete the token (so it works once), store the
   * new hash, clear `mustChangePassword` and the lockout, and delete all the
   * account's sessions (data-model §3.2).
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const tokenHash = hashResetToken(token);
    // A cheap check first, so a wrong token never costs a bcrypt hash.
    const usable = await this.tokenModel.exists({
      tokenHash,
      expiresAt: { $gt: new Date() },
    });
    if (!usable) throw invalidResetLink();

    // Hashed before the transaction: it's slow and needn't be redone on a retry.
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        // Deleting is what makes the link single-use: of two parallel resets,
        // only one finds the token.
        const stored = await this.tokenModel
          .findOneAndDelete(
            { tokenHash, expiresAt: { $gt: new Date() } },
            { session },
          )
          .lean();
        if (!stored) throw invalidResetLink();

        const result = await this.userModel.updateOne(
          { _id: stored.userId, status: UserStatus.ACTIVE },
          {
            $set: {
              passwordHash,
              mustChangePassword: false,
              failedLoginAttempts: 0,
              lockedUntil: null,
            },
          },
          { session },
        );
        if (result.matchedCount === 0) throw invalidResetLink();

        await this.sessionModel.deleteMany(
          { userId: stored.userId },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
  }

  private emailText(token: string): string {
    const link = new URL(
      '/reset-password',
      this.config.get<string>('FRONTEND_URL', 'http://localhost:3000'),
    );
    link.searchParams.set('token', token);
    return [
      'We received a request to reset the password of your account.',
      '',
      `Open this link within 30 minutes to choose a new password:`,
      link.toString(),
      '',
      'The link works once, and a newer request replaces it.',
      'If you did not ask for this, ignore this email; your password stays the same.',
    ].join('\n');
  }
}
