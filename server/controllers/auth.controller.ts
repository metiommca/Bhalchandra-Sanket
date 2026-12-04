import type { Request, Response } from 'express';
import { env } from '../config/env.ts';
import { extractBearerToken } from '../middlewares/auth.ts';
import type { AuthedRequest } from '../middlewares/requestId.ts';
import { authService } from '../services/auth.service.ts';
import { AppError } from '../utils/appError.ts';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const secureFlag = env.nodeEnv === 'production';
  res.cookie('medistock_token', accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureFlag,
    path: '/',
    maxAge: 12 * 60 * 60 * 1000,
  });
  res.cookie('medistock_refresh', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureFlag,
    path: '/',
    maxAge: env.refreshTokenTtlDays * 86400 * 1000,
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('medistock_token', { path: '/' });
  res.clearCookie('medistock_refresh', { path: '/' });
}

export const authController = {
  async login(req: AuthedRequest, res: Response): Promise<void> {
    const { email, password, portalRole } = req.body as {
      email: string;
      password: string;
      portalRole?: string;
    };
    const result = await authService.login({
      email,
      password,
      portalRole,
      userAgent: req.headers['user-agent'],
      requestId: req.requestId,
    });

    setAuthCookies(res, result.session.token, result.refreshToken);
    res.json(result.session);
  },

  async refresh(req: AuthedRequest, res: Response): Promise<void> {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
    const refreshToken = cookies?.medistock_refresh;
    if (!refreshToken) {
      throw AppError.unauthorized('Refresh session missing. Please sign in again.');
    }

    const result = await authService.refresh({
      refreshToken,
      userAgent: req.headers['user-agent'],
      requestId: req.requestId,
    });
    setAuthCookies(res, result.session.token, result.refreshToken);
    res.json(result.session);
  },

  async logout(req: AuthedRequest, res: Response): Promise<void> {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
    const accessToken = extractBearerToken(req);
    const refreshToken = cookies?.medistock_refresh ?? null;

    await authService.logout({ accessToken, refreshToken });
    clearAuthCookies(res);
    res.json({ ok: true });
  },

  async session(req: AuthedRequest, res: Response): Promise<void> {
    res.json({
      token: req.authToken,
      user: req.authUser,
      store: req.authStore ?? null,
    });
  },

  async registerStore(req: AuthedRequest, res: Response): Promise<void> {
    const body = req.body as {
      storeName: string;
      city?: string;
      address: string;
      phone: string;
      licenceNo: string;
      gstin: string;
      ownerName: string;
      email: string;
      password: string;
    };

    const result = await authService.registerStoreAndOwner({
      ...body,
      requestId: req.requestId,
    });

    res.status(201).json({
      store: result.store,
      user: result.user,
      message: 'Store registered as pending review. Visible in patient search once verified by admin.',
    });
  },
};
