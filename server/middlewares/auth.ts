import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { RefreshSessionModel } from '../models/RefreshSession.model.ts';
import { StoreModel } from '../models/Store.model.ts';
import { UserModel } from '../models/User.model.ts';
import { AppError } from '../utils/appError.ts';
import { sanitizeUser } from '../utils/sanitize.ts';
import type { AuthedRequest } from './requestId.ts';

export interface AccessTokenPayload {
  sub: string;
  role: string;
  storeId: string | null;
  sid: string;
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  if (cookies?.medistock_token) {
    return cookies.medistock_token;
  }
  return null;
}

export async function requireAuth(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw AppError.unauthorized('Authentication required. Please sign in again.');
    }

    let decoded: AccessTokenPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as AccessTokenPayload;
    } catch {
      throw AppError.unauthorized('Session expired or invalid. Please sign in again.');
    }

    // Verify refresh session hasn't been revoked (logout / disabled / suspended)
    if (decoded.sid) {
      const session = await RefreshSessionModel.findOne({
        sessionId: decoded.sid,
        userId: decoded.sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).lean();

      if (!session) {
        throw AppError.unauthorized('Session has been revoked or expired. Please sign in again.');
      }
    }

    const user = await UserModel.findOne({ id: decoded.sub }).lean();
    if (!user || user.status !== 'active') {
      throw AppError.unauthorized('Account is disabled or unavailable.');
    }

    const store = user.storeId
      ? await StoreModel.findOne({ id: user.storeId }).lean()
      : null;

    req.authUser = sanitizeUser(user);
    req.authStore = store ?? null;
    req.authToken = token;
    req.authSessionId = decoded.sid;
    next();
  } catch (err) {
    next(err);
  }
}
