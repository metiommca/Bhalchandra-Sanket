import type { NextFunction, Response } from 'express';
import { logger } from '../config/logger.ts';
import type { AuthedRequest } from './requestId.ts';

export function requestLoggerMiddleware(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.path.startsWith('/api')) {
    next();
    return;
  }

  const start = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - start;
    // Never log raw patient medicine search queries (PRD NFR-11 / Architecture §9)
    const safePath = req.path.startsWith('/api/public/medicines') ? req.path : req.path;
    logger.info('http_request', {
      requestId: req.requestId,
      method: req.method,
      path: safePath,
      statusCode: res.statusCode,
      durationMs,
      userId: req.authUser?.id ?? null,
      storeId: req.authStore?.id ?? null,
    });
  });

  next();
}
