import type { NextFunction, Response } from 'express';
import type { UserPermissions } from '../../src/shared/types.ts';
import { AuditEventModel } from '../models/AuditEvent.model.ts';
import { AppError } from '../utils/appError.ts';
import { shortId } from '../utils/crypto.ts';
import type { AuthedRequest } from './requestId.ts';

export async function requireStoreAccess(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.authUser || !req.authStore || req.authUser.role === 'admin') {
      throw AppError.forbidden('Store role access required.');
    }

    const requestedStoreId =
      (typeof req.headers['x-store-id'] === 'string' && req.headers['x-store-id'].trim()) ||
      (typeof req.query.storeId === 'string' && req.query.storeId.trim()) ||
      (req.body &&
      typeof req.body === 'object' &&
      typeof (req.body as { storeId?: unknown }).storeId === 'string'
        ? ((req.body as { storeId: string }).storeId).trim()
        : undefined);

    if (requestedStoreId && requestedStoreId !== req.authStore.id) {
      await AuditEventModel.create({
        id: shortId('AUD'),
        storeId: req.authStore.id,
        actorName: `${req.authUser.name} (${req.authUser.role})`,
        actorRole: req.authUser.role,
        action: 'SECURITY_CROSS_TENANT',
        entity: requestedStoreId,
        details: `Blocked cross-tenant access attempt from ${req.authStore.id} to ${requestedStoreId}`,
        requestId: req.requestId ?? shortId('req'),
        createdAt: new Date().toISOString(),
      });
      throw AppError.forbidden('Tenant isolation violation: cross-store access denied.');
    }

    if (req.authStore.status === 'suspended' && req.method !== 'GET') {
      throw AppError.forbidden('Store is currently suspended. New operations are blocked.');
    }

    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: AuthedRequest, _res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    next(AppError.forbidden('Platform Administrator authorization required.'));
    return;
  }
  next();
}

export function requireOwner(message = 'Only store owners can perform this action.') {
  return (req: AuthedRequest, _res: Response, next: NextFunction): void => {
    if (!req.authUser || req.authUser.role !== 'owner') {
      next(AppError.forbidden(message));
      return;
    }
    next();
  };
}

export function requirePermission(permission: keyof UserPermissions, message: string) {
  return (req: AuthedRequest, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(AppError.unauthorized());
      return;
    }
    if (req.authUser.role === 'owner' || req.authUser.permissions[permission]) {
      next();
      return;
    }
    next(AppError.forbidden(message));
  };
}
