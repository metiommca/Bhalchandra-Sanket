import type { NextFunction, Response } from 'express';
import { env } from '../config/env.ts';
import { logger } from '../config/logger.ts';
import { ERROR_CODES } from '../constants/errorCodes.ts';
import { AppError } from '../utils/appError.ts';
import type { AuthedRequest } from './requestId.ts';

export function notFoundApiHandler(req: AuthedRequest, res: Response): void {
  res.status(404).json({
    success: false,
    code: ERROR_CODES.NOT_FOUND,
    message: `API endpoint not found: ${req.method} ${req.path}`,
    error: `API endpoint not found: ${req.method} ${req.path}`,
    requestId: req.requestId,
    errors: [],
  });
}

export function errorHandler(
  err: unknown,
  req: AuthedRequest,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      error: err.message,
      requestId: req.requestId,
      errors: err.errors,
    });
    return;
  }

  // Handle MongoDB duplicate key errors cleanly
  if (
    err &&
    typeof err === 'object' &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    const message = 'Duplicate record conflict.';
    res.status(409).json({
      success: false,
      code: ERROR_CODES.CONFLICT,
      message,
      error: message,
      requestId: req.requestId,
      errors: [],
    });
    return;
  }

  // Handle malformed JSON payloads
  if (err instanceof SyntaxError && 'body' in err) {
    const message = 'Invalid JSON request payload.';
    res.status(400).json({
      success: false,
      code: ERROR_CODES.BAD_REQUEST,
      message,
      error: message,
      requestId: req.requestId,
      errors: [],
    });
    return;
  }

  logger.error('unhandled_api_error', {
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    errorName: err instanceof Error ? err.name : 'UnknownError',
    errorMessage: err instanceof Error ? err.message : String(err),
    stack: env.nodeEnv === 'production' ? undefined : err instanceof Error ? err.stack : undefined,
  });

  const message =
    env.nodeEnv === 'production'
      ? 'An unexpected internal server error occurred.'
      : err instanceof Error
        ? err.message
        : 'Internal server error';

  res.status(500).json({
    success: false,
    code: ERROR_CODES.INTERNAL_ERROR,
    message,
    error: message,
    requestId: req.requestId,
    errors: [],
  });
}
