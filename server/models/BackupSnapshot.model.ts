import mongoose, { Schema } from 'mongoose';
import type { BackupSnapshot } from '../../src/shared/types.ts';

export interface BackupSnapshotDocument extends BackupSnapshot {
  checksum?: string;
}

const BackupSnapshotSchema = new Schema<BackupSnapshotDocument>(
  {
    id: { type: String, required: true, unique: true, index: true },
    createdAt: { type: String, required: true },
    operatorName: { type: String, required: true },
    storeCount: { type: Number, required: true },
    batchCount: { type: Number, required: true },
    invoiceCount: { type: Number, required: true },
    reconciledStatus: { type: String, enum: ['passed', 'pending'], required: true },
    lastRestoreTestedAt: { type: String, required: true },
    checksum: { type: String },
  },
  { timestamps: false, versionKey: false }
);

BackupSnapshotSchema.index({ createdAt: -1 });

export const BackupSnapshotModel =
  (mongoose.models.BackupSnapshot as mongoose.Model<BackupSnapshotDocument>) ||
  mongoose.model<BackupSnapshotDocument>('BackupSnapshot', BackupSnapshotSchema);
