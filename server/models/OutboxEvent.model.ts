import mongoose, { Schema } from 'mongoose';

export type OutboxStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface OutboxEventDoc {
  id: string;
  storeId: string | null;
  eventType: string;
  payload: Record<string, unknown>;
  status: OutboxStatus;
  attempts: number;
  maxAttempts: number;
  nextRunAt: Date;
  lockedUntil: Date | null;
  lastError?: string;
  createdAt: Date;
  processedAt?: Date | null;
}

const OutboxEventSchema = new Schema<OutboxEventDoc>(
  {
    id: { type: String, required: true, unique: true },
    storeId: { type: String, default: null },
    eventType: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true, default: {} },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      required: true,
      default: 'pending',
    },
    attempts: { type: Number, required: true, default: 0 },
    maxAttempts: { type: Number, required: true, default: 5 },
    nextRunAt: { type: Date, required: true, default: () => new Date() },
    lockedUntil: { type: Date, default: null },
    lastError: { type: String },
    createdAt: { type: Date, required: true, default: () => new Date() },
    processedAt: { type: Date, default: null },
  },
  { timestamps: false, versionKey: false }
);

OutboxEventSchema.index({ status: 1, nextRunAt: 1 });
OutboxEventSchema.index({ storeId: 1, createdAt: -1 });

export const OutboxEventModel =
  (mongoose.models.OutboxEvent as mongoose.Model<OutboxEventDoc>) ||
  mongoose.model<OutboxEventDoc>('OutboxEvent', OutboxEventSchema);
