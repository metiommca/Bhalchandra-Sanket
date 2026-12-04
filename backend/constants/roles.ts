import type { UserRole } from '../../src/shared/types.ts';

export const ROLES: Record<string, UserRole> = {
  OWNER: 'owner',
  PHARMACIST: 'pharmacist',
  ADMIN: 'admin',
};

export const STORE_ROLES: UserRole[] = ['owner', 'pharmacist'];
