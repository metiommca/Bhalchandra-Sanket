import type { ClientSession } from 'mongoose';
import type { Store } from '../../src/shared/types.ts';
import { LicenceModel, type LicenceDoc } from '../models/Licence.model.ts';
import { RefreshSessionModel, type RefreshSessionDoc } from '../models/RefreshSession.model.ts';
import { StoreModel } from '../models/Store.model.ts';
import { UserModel, type UserDocument } from '../models/User.model.ts';

export const authRepository = {
  async findUserByEmail(email: string): Promise<UserDocument | null> {
    return UserModel.findOne({ email: email.trim().toLowerCase() }).select({ _id: 0 }).lean();
  },

  async findUserById(id: string): Promise<UserDocument | null> {
    return UserModel.findOne({ id }).select({ _id: 0 }).lean();
  },

  async findStoreById(id: string): Promise<Store | null> {
    return StoreModel.findOne({ id }).select({ _id: 0 }).lean();
  },

  async countStores(session?: ClientSession): Promise<number> {
    return StoreModel.countDocuments({}, session ? { session } : undefined);
  },

  async createStore(store: Store, session?: ClientSession): Promise<Store> {
    await StoreModel.create([store], session ? { session } : undefined);
    return store;
  },

  async createUser(user: UserDocument, session?: ClientSession): Promise<UserDocument> {
    await UserModel.create([user], session ? { session } : undefined);
    return user;
  },

  async createLicence(licence: LicenceDoc, session?: ClientSession): Promise<LicenceDoc> {
    await LicenceModel.create([licence], session ? { session } : undefined);
    return licence;
  },

  async createRefreshSession(
    doc: RefreshSessionDoc,
    session?: ClientSession
  ): Promise<RefreshSessionDoc> {
    await RefreshSessionModel.create([doc], session ? { session } : undefined);
    return doc;
  },

  async findActiveRefreshSessionByHash(tokenHash: string): Promise<RefreshSessionDoc | null> {
    return RefreshSessionModel.findOne({
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .select({ _id: 0 })
      .lean();
  },

  async findRefreshSessionByHash(tokenHash: string): Promise<RefreshSessionDoc | null> {
    return RefreshSessionModel.findOne({ tokenHash }).select({ _id: 0 }).lean();
  },

  async revokeRefreshSessionById(sessionId: string, session?: ClientSession): Promise<void> {
    await RefreshSessionModel.updateOne(
      { sessionId },
      { $set: { revokedAt: new Date() } },
      session ? { session } : undefined
    );
  },

  async revokeAllUserSessions(userId: string, session?: ClientSession): Promise<void> {
    await RefreshSessionModel.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      session ? { session } : undefined
    );
  },
};
