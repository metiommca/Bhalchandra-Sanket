import { ERROR_CODES, type ErrorCode } from '../constants/errorCodes.ts';

export interface FieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly errors: FieldError[];

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    errors: FieldError[] = []
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
  }

  static badRequest(message: string, errors: FieldError[] = []): AppError {
    return new AppError(400, ERROR_CODES.BAD_REQUEST, message, errors);
  }

  static validation(message = 'Validation failed', errors: FieldError[] = []): AppError {
    return new AppError(400, ERROR_CODES.VALIDATION_ERROR, message, errors);
  }

  static unauthorized(message = 'Authentication required. Please sign in again.'): AppError {
    return new AppError(401, ERROR_CODES.UNAUTHORIZED, message);
  }

  static forbidden(message = 'Access denied.'): AppError {
    return new AppError(403, ERROR_CODES.FORBIDDEN, message);
  }

  static notFound(message = 'Resource not found.'): AppError {
    return new AppError(404, ERROR_CODES.NOT_FOUND, message);
  }

  static conflict(message: string): AppError {
    return new AppError(409, ERROR_CODES.CONFLICT, message);
  }

  static rateLimited(message: string): AppError {
    return new AppError(429, ERROR_CODES.RATE_LIMITED, message);
  }
}
