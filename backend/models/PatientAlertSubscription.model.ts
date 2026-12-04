import mongoose, { Schema } from 'mongoose';

export interface PatientAlertSubscriptionDoc {
  id: string;
  medicineId: string;
  medicineName: string;
  city: string;
  email: string;
  active: boolean;
  createdAt: string;
}

const PatientAlertSubscriptionSchema = new Schema<PatientAlertSubscriptionDoc>(
  {
    id: { type: String, required: true, unique: true },
    medicineId: { type: String, required: true },
    medicineName: { type: String, required: true },
    city: { type: String, required: true, default: 'Bengaluru' },
    email: { type: String, required: true, lowercase: true, trim: true },
    active: { type: Boolean, required: true, default: true },
    createdAt: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

PatientAlertSubscriptionSchema.index({ medicineId: 1, email: 1 }, { unique: true });
PatientAlertSubscriptionSchema.index({ medicineId: 1, active: 1 });

export const PatientAlertSubscriptionModel =
  (mongoose.models.PatientAlertSubscription as mongoose.Model<PatientAlertSubscriptionDoc>) ||
  mongoose.model<PatientAlertSubscriptionDoc>(
    'PatientAlertSubscription',
    PatientAlertSubscriptionSchema
  );
