import mongoose, { Schema } from 'mongoose';
import type { AuditEvent } from '../../src/shared/types.ts';

const AuditEventSchema = new Schema<AuditEvent>(
  {
    id: { type: String, required: true, unique: true, index: true },
    storeId: { type: String, default: null },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    details: { type: String, required: true },
    beforeValue: { type: String },
    afterValue: { type: String },
    reason: { type: String },
    requestId: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

AuditEventSchema.index({ createdAt: -1 });
AuditEventSchema.index({ storeId: 1, createdAt: -1 });

export const AuditEventModel =
  (mongoose.models.AuditEvent as mongoose.Model<AuditEvent>) ||
  mongoose.model<AuditEvent>('AuditEvent', AuditEventSchema);
