import type { ClientSession } from 'mongoose';
import type { UserAccount } from '../../src/shared/types.ts';
import { UserModel, type UserDocument } from '../models/User.model.ts';

export const staffRepository = {
  async findStoreStaff(storeId: string): Promise<UserDocument[]> {
    return UserModel.find({ storeId }).select({ _id: 0 }).sort({ role: 1, name: 1 }).lean();
  },

  async findStoreStaffById(
    storeId: string,
    userId: string,
    session?: ClientSession
  ): Promise<UserDocument | null> {
    return UserModel.findOne({ id: userId, storeId }, null, session ? { session } : undefined)
      .select({ _id: 0 })
      .lean();
  },

  async updateStaffStatus(
    storeId: string,
    userId: string,
    status: UserAccount['status'],
    session: ClientSession
  ): Promise<UserDocument | null> {
    return UserModel.findOneAndUpdate(
      { id: userId, storeId },
      { $set: { status } },
      { returnDocument: 'after', session }
    )
      .select({ _id: 0 })
      .lean();
  },
};
