import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import { ErrorCode } from '../../../common/errors/error-codes.js';
import { EmailDeliveryService } from '../../notifications/email-delivery.service.js';
import { User, UserStatus } from '../schemas/user.schema.js';

const VERIFICATION_LIFETIME_MS = 24 * 60 * 60 * 1000;
export const VERIFICATION_TOKEN_PATTERN =
  /^[0-9a-f]{24}\.[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/;

function invalidLink() {
  return new BadRequestException({
    code: ErrorCode.InvalidVerificationLink,
    message:
      'This verification link is invalid or expired. Request a new link.',
  });
}

@Injectable()
export class EmailVerificationService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectConnection() private readonly connection: Connection,
    private readonly deliveries: EmailDeliveryService,
    private readonly config: ConfigService,
  ) {}

  /** ACC-02: fresh, non-secret request identity; no bearer token is stored. */
  newRequest() {
    return {
      emailVerificationId: randomUUID(),
      emailVerificationExpiresAt: new Date(
        Date.now() + VERIFICATION_LIFETIME_MS,
      ),
    };
  }

  /** ACC-02: persist the delivery with the account, even while SMTP is disabled. */
  async enqueue(
    userId: string,
    requestId: string,
    session: ClientSession,
  ): Promise<void> {
    await this.deliveries.enqueueVerification(userId, requestId, { session });
  }

  /**
   * ACC-02: the registered notification adapter generates the current link on
   * delivery. Replaced, expired, used or deactivated requests return null.
   */
  async getLink(userId: string, requestId: string): Promise<string | null> {
    if (!/^[0-9a-f]{24}$/i.test(userId) || !/^[0-9a-f-]{36}$/.test(requestId)) {
      throw invalidLink();
    }
    const user = await this.users.exists({
      _id: userId,
      emailVerifiedAt: { $type: 10 },
      emailVerificationId: requestId,
      emailVerificationExpiresAt: { $gt: new Date() },
      status: { $ne: UserStatus.DEACTIVATED },
    });
    if (!user) return null;
    const id = user._id.toString();
    const url = new URL(
      '/api/auth/verify-email',
      this.config.getOrThrow<string>('FRONTEND_URL'),
    );
    url.searchParams.set(
      'token',
      `${id}.${requestId}.${this.signature(id, requestId)}`,
    );
    return url.toString();
  }

  /** ACC-02: a conditional update consumes a valid link exactly once. */
  async verify(token: string): Promise<void> {
    if (!VERIFICATION_TOKEN_PATTERN.test(token)) throw invalidLink();
    const [userId, requestId, signature] = token.split('.');
    const expected = this.signature(userId, requestId);
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      throw invalidLink();
    }
    const now = new Date();
    const result = await this.users.updateOne(
      {
        _id: userId,
        emailVerifiedAt: { $type: 10 },
        emailVerificationId: requestId,
        emailVerificationExpiresAt: { $gt: now },
        status: { $ne: UserStatus.DEACTIVATED },
      },
      {
        $set: { emailVerifiedAt: now },
        $unset: { emailVerificationId: 1, emailVerificationExpiresAt: 1 },
      },
    );
    if (result.matchedCount !== 1) throw invalidLink();
  }

  /**
   * ACC-02: always answers 204 for a valid email. Only pending accounts rotate
   * their link; the new identity and delivery commit together.
   */
  async resend(email: string): Promise<void> {
    await this.connection.transaction(async (session) => {
      const request = this.newRequest();
      const user = await this.users
        .findOneAndUpdate(
          {
            email,
            emailVerifiedAt: { $type: 10 },
            status: { $ne: UserStatus.DEACTIVATED },
          },
          { $set: request },
          { session, returnDocument: 'after' },
        )
        .lean();
      if (user) {
        await this.enqueue(
          user._id.toString(),
          request.emailVerificationId,
          session,
        );
      }
    });
  }

  private signature(userId: string, requestId: string): string {
    return createHmac(
      'sha256',
      this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    )
      .update(`email-verification:${userId}:${requestId}`)
      .digest('base64url');
  }
}
