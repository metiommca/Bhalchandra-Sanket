import mongoose, { Schema } from 'mongoose';

export interface RefreshSessionDoc {
  sessionId: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  userAgent?: string;
  createdAt: Date;
}

const RefreshSessionSchema = new Schema<RefreshSessionDoc>(
  {
    sessionId: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    userAgent: { type: String },
    createdAt: { type: Date, default: () => new Date() },
  },
  { timestamps: false, versionKey: false }
);

RefreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshSessionModel =
  (mongoose.models.RefreshSession as mongoose.Model<RefreshSessionDoc>) ||
  mongoose.model<RefreshSessionDoc>('RefreshSession', RefreshSessionSchema);
