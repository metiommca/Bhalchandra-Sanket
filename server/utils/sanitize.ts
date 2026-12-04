import type { UserAccount } from '../../src/shared/types.ts';

export interface UserLike extends UserAccount {
  passwordHash?: string;
  _id?: unknown;
  __v?: unknown;
}

export function sanitizeUser(user: UserLike): UserAccount {
  return {
    id: user.id,
    name: user.name,
    initials: user.initials,
    email: user.email,
    role: user.role,
    storeId: user.storeId ?? null,
    shiftLabel: user.shiftLabel,
    status: user.status,
    permissions: {
      canViewExpenses: Boolean(user.permissions?.canViewExpenses),
      canApproveReturns: Boolean(user.permissions?.canApproveReturns),
      canAdjustStock: Boolean(user.permissions?.canAdjustStock),
    },
  };
}

export function stripMongoFields<T extends Record<string, unknown>>(doc: T): Omit<T, '_id' | '__v'> {
  const { _id: _ignoredId, __v: _ignoredV, ...rest } = doc;
  return rest;
}
