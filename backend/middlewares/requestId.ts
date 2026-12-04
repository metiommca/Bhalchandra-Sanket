import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Store, UserAccount } from '../../src/shared/types.ts';

export interface AuthedRequest extends Request {
  requestId?: string;
  authUser?: UserAccount;
  authStore?: Store | null;
  authToken?: string;
  authSessionId?: string;
}

export function requestIdMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  const incoming = req.headers['x-request-id'];
  const id =
    typeof incoming === 'string' && incoming.trim().length > 0 && incoming.length <= 64
      ? incoming.trim()
      : `req-${crypto.randomUUID().slice(0, 8)}`;
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
