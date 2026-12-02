import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

/**
 * The account's current "forgot password" link (ACC-07). At most one per
 * account: a newer request overwrites it, so the older link stops working.
 * Using it deletes it, so a link works once.
 */
@Schema({ collection: 'password_reset_tokens', timestamps: true })
export class PasswordResetToken {
  /** → users; unique, one token per account. */
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  userId!: Types.ObjectId;

  /** SHA-256 of the token in the link; the token itself is never stored. */
  @Prop({ type: String, required: true })
  tokenHash!: string;

  /** Request time + 30 minutes. TTL-deleted once passed. */
  @Prop({ type: Date, required: true })
  expiresAt!: Date;
}

export type PasswordResetTokenDocument = HydratedDocument<PasswordResetToken>;
export const PasswordResetTokenSchema =
  SchemaFactory.createForClass(PasswordResetToken);
PasswordResetTokenSchema.index({ userId: 1 }, { unique: true });
PasswordResetTokenSchema.index({ tokenHash: 1 }, { unique: true });
PasswordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
