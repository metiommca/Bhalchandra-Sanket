import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { AuthSession, Store, UserAccount } from '../../src/shared/types.ts';
import { withDbTransaction } from '../config/database.ts';
import { env } from '../config/env.ts';
import { loginThrottle } from '../middlewares/rateLimiter.ts';
import { getNextSequence } from '../models/Counter.model.ts';
import { auditRepository } from '../repositories/audit.repository.ts';
import { authRepository } from '../repositories/auth.repository.ts';
import { outboxRepository } from '../repositories/outbox.repository.ts';
import { AppError } from '../utils/appError.ts';
import { hashPassword, sha256, shortId, verifyPassword } from '../utils/crypto.ts';
import { sanitizeUser } from '../utils/sanitize.ts';

export interface LoginResult {
  session: AuthSession;
  refreshToken: string;
}

function signAccessToken(user: UserAccount, sessionId: string): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      storeId: user.storeId ?? null,
      sid: sessionId,
    },
    env.jwtSecret,
    { expiresIn: env.jwtAccessTtl as SignOptions['expiresIn'] }
  );
}

export const authService = {
  async login(input: {
    email: string;
    password: string;
    portalRole?: string;
    userAgent?: string;
    requestId?: string;
  }): Promise<LoginResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const throttle = loginThrottle.check(normalizedEmail);
    if (!throttle.allowed) {
      throw AppError.rateLimited(
        `Too many login attempts. Please wait ${throttle.retryAfterSec}s before trying again.`
      );
    }

    const user = await authRepository.findUserByEmail(normalizedEmail);
    const valid = user ? verifyPassword(input.password, user.passwordHash) : false;

    if (!user || !valid || user.status !== 'active') {
      loginThrottle.recordFailure(normalizedEmail);
      await auditRepository.append({
        storeId: user?.storeId ?? null,
        actorName: normalizedEmail,
        actorRole: 'unknown',
        action: 'AUTH_FAILED',
        entity: normalizedEmail,
        details: 'Rejected sign-in attempt (invalid credentials or disabled account)',
        requestId: input.requestId,
      });
      throw AppError.unauthorized('Invalid credentials. Please check your email and password.');
    }

    if (input.portalRole && input.portalRole !== user.role) {
      loginThrottle.recordFailure(normalizedEmail);
      throw AppError.unauthorized('Invalid credentials or portal role mismatch.');
    }

    const store = user.storeId ? await authRepository.findStoreById(user.storeId) : null;
    if (store && store.status === 'suspended') {
      throw AppError.forbidden('This pharmacy store is suspended. Contact platform administration.');
    }

    loginThrottle.clear(normalizedEmail);

    const sessionId = shortId('SES', 6);
    const rawRefreshToken = crypto.randomBytes(32).toString('hex');
    const refreshExpiresAt = new Date(Date.now() + env.refreshTokenTtlDays * 86400 * 1000);
    const safeUser = sanitizeUser(user);
    const accessToken = signAccessToken(safeUser, sessionId);

    await withDbTransaction(async (session) => {
      await authRepository.createRefreshSession(
        {
          sessionId,
          userId: user.id,
          tokenHash: sha256(rawRefreshToken),
          expiresAt: refreshExpiresAt,
          revokedAt: null,
          userAgent: input.userAgent,
          createdAt: new Date(),
        },
        session
      );

      await auditRepository.append(
        {
          storeId: store?.id ?? null,
          actorName: `${user.name} (${user.role})`,
          actorRole: user.role,
          action: 'AUTH_LOGIN',
          entity: user.id,
          details: `Signed in to ${user.role} portal`,
          requestId: input.requestId,
        },
        session
      );
    });

    return {
      session: { token: accessToken, user: safeUser, store },
      refreshToken: rawRefreshToken,
    };
  },

  async refresh(input: {
    refreshToken: string;
    userAgent?: string;
    requestId?: string;
  }): Promise<LoginResult> {
    const tokenHash = sha256(input.refreshToken);
    const existing = await authRepository.findRefreshSessionByHash(tokenHash);

    if (!existing) {
      throw AppError.unauthorized('Invalid or expired refresh session.');
    }

    // Reuse detection: if a revoked refresh token is presented, revoke all user sessions
    if (existing.revokedAt || existing.expiresAt <= new Date()) {
      await authRepository.revokeAllUserSessions(existing.userId);
      throw AppError.unauthorized('Refresh session expired or revoked. Please sign in again.');
    }

    const user = await authRepository.findUserById(existing.userId);
    if (!user || user.status !== 'active') {
      await authRepository.revokeAllUserSessions(existing.userId);
      throw AppError.unauthorized('Account is disabled or unavailable.');
    }

    const store = user.storeId ? await authRepository.findStoreById(user.storeId) : null;
    if (store && store.status === 'suspended') {
      await authRepository.revokeAllUserSessions(user.id);
      throw AppError.forbidden('This pharmacy store is suspended. Contact platform administration.');
    }

    const nextSessionId = shortId('SES', 6);
    const nextRawRefresh = crypto.randomBytes(32).toString('hex');
    const refreshExpiresAt = new Date(Date.now() + env.refreshTokenTtlDays * 86400 * 1000);
    const safeUser = sanitizeUser(user);
    const accessToken = signAccessToken(safeUser, nextSessionId);

    await withDbTransaction(async (session) => {
      await authRepository.revokeRefreshSessionById(existing.sessionId, session);
      await authRepository.createRefreshSession(
        {
          sessionId: nextSessionId,
          userId: user.id,
          tokenHash: sha256(nextRawRefresh),
          expiresAt: refreshExpiresAt,
          revokedAt: null,
          userAgent: input.userAgent,
          createdAt: new Date(),
        },
        session
      );
    });

    return {
      session: { token: accessToken, user: safeUser, store },
      refreshToken: nextRawRefresh,
    };
  },

  async logout(input: { accessToken?: string | null; refreshToken?: string | null }): Promise<void> {
    if (input.refreshToken) {
      const existing = await authRepository.findRefreshSessionByHash(sha256(input.refreshToken));
      if (existing && !existing.revokedAt) {
        await authRepository.revokeRefreshSessionById(existing.sessionId);
      }
    }
    if (input.accessToken) {
      try {
        const decoded = jwt.verify(input.accessToken, env.jwtSecret) as { sid?: string };
        if (decoded.sid) {
          await authRepository.revokeRefreshSessionById(decoded.sid);
        }
      } catch {
        // Ignore expired/invalid token on logout
      }
    }
  },

  async registerStoreAndOwner(input: {
    storeName: string;
    city?: string;
    address: string;
    phone: string;
    licenceNo: string;
    gstin: string;
    ownerName: string;
    email: string;
    password: string;
    requestId?: string;
  }): Promise<{ store: Store; user: UserAccount }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await authRepository.findUserByEmail(normalizedEmail);
    if (existing) {
      throw AppError.conflict('An account with this email already exists.');
    }

    const seq = await getNextSequence('store', 5);
    const storeId = `TENANT-${String(seq).padStart(2, '0')}`;

    return withDbTransaction(async (session) => {
      const store: Store = {
        id: storeId,
        name: input.storeName.trim(),
        shortName: input.storeName.trim().split(' ').slice(0, 2).join(' '),
        city: input.city?.trim() || 'Bengaluru',
        address: input.address.trim(),
        distanceKm: 2.5,
        phone: input.phone.trim(),
        ownerName: input.ownerName.trim(),
        licenceNo: input.licenceNo.trim(),
        gstin: input.gstin.trim().toUpperCase(),
        status: 'pending',
        lastStockUpdatedAt: new Date().toISOString(),
      };

      const initials = input.ownerName
        .trim()
        .split(/\s+/)
        .map((s) => s[0]?.toUpperCase() ?? '')
        .join('')
        .slice(0, 2);

      const userId = shortId('USR', 3);
      const userDoc = {
        id: userId,
        name: input.ownerName.trim(),
        initials: initials || 'OW',
        email: normalizedEmail,
        passwordHash: hashPassword(input.password),
        role: 'owner' as const,
        storeId,
        shiftLabel: 'Owner • Shift 1',
        status: 'active' as const,
        permissions: { canViewExpenses: true, canApproveReturns: true, canAdjustStock: true },
      };

      await authRepository.createStore(store, session);
      await authRepository.createUser(userDoc, session);
      await authRepository.createLicence(
        {
          id: shortId('LIC', 4),
          storeId,
          planName: 'Pilot Standard',
          status: 'pending',
        },
        session
      );

      await auditRepository.append(
        {
          storeId,
          actorName: `${userDoc.name} (Owner)`,
          actorRole: 'owner',
          action: 'STORE_REGISTERED',
          entity: storeId,
          details: `New store ${store.name} submitted for admin verification`,
          requestId: input.requestId,
        },
        session
      );

      await outboxRepository.enqueue(
        {
          storeId,
          eventType: 'STORE_REGISTERED',
          payload: { storeId, storeName: store.name, city: store.city },
        },
        session
      );

      return { store, user: sanitizeUser(userDoc) };
    });
  },
};
