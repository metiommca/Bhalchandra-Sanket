import mongoose, { Schema } from 'mongoose';
import type { UserAccount } from '../../src/shared/types.ts';

export interface UserDocument extends UserAccount {
  passwordHash: string;
}

const UserSchema = new Schema<UserDocument>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    initials: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['owner', 'pharmacist', 'admin'], required: true },
    storeId: { type: String, default: null },
    shiftLabel: { type: String, required: true },
    status: {
      type: String,
      enum: ['invited', 'active', 'disabled'],
      required: true,
      default: 'active',
    },
    permissions: {
      canViewExpenses: { type: Boolean, default: false },
      canApproveReturns: { type: Boolean, default: false },
      canAdjustStock: { type: Boolean, default: false },
    },
  },
  { timestamps: false, versionKey: false }
);

UserSchema.index({ storeId: 1, role: 1 });

export const UserModel =
  (mongoose.models.User as mongoose.Model<UserDocument>) ||
  mongoose.model<UserDocument>('User', UserSchema);
