import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';

export const FavouriteTargetType = {
  HOTEL: 'hotel',
  ITINERARY: 'itinerary',
} as const;
export type FavouriteTargetType =
  (typeof FavouriteTargetType)[keyof typeof FavouriteTargetType];

@Schema({
  collection: 'favourites',
  timestamps: { createdAt: true, updatedAt: false },
})
export class Favourite {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  userId!: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    enum: Object.values(FavouriteTargetType),
  })
  targetType!: FavouriteTargetType;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  targetId!: Types.ObjectId;

  createdAt!: Date;
}

export type FavouriteDocument = HydratedDocument<Favourite>;
export const FavouriteSchema = SchemaFactory.createForClass(Favourite);
FavouriteSchema.index(
  { userId: 1, targetType: 1, targetId: 1 },
  { unique: true },
);
FavouriteSchema.index({ userId: 1, createdAt: -1, _id: -1 });
