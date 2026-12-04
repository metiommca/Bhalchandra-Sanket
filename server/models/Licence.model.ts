import mongoose, { Schema } from 'mongoose';

export interface LicenceDoc {
  id: string;
  storeId: string;
  planName: string;
  status: 'pending' | 'active' | 'revoked';
  activatedAt?: string;
  activatedBy?: string;
}

const LicenceSchema = new Schema<LicenceDoc>(
  {
    id: { type: String, required: true, unique: true },
    storeId: { type: String, required: true, unique: true },
    planName: { type: String, required: true, default: 'Pilot Standard' },
    status: { type: String, enum: ['pending', 'active', 'revoked'], required: true, default: 'pending' },
    activatedAt: { type: String },
    activatedBy: { type: String },
  },
  { timestamps: false, versionKey: false }
);

export const LicenceModel =
  (mongoose.models.Licence as mongoose.Model<LicenceDoc>) ||
  mongoose.model<LicenceDoc>('Licence', LicenceSchema);
