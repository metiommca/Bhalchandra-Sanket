import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { AppError } from '../utils/appError.ts';

interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const fieldErrors: Array<{ field: string; message: string }> = [];

    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          fieldErrors.push({
            field: issue.path.join('.') || 'params',
            message: issue.message,
          });
        }
      } else {
        req.params = parsed.data as Request['params'];
      }
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          fieldErrors.push({
            field: issue.path.join('.') || 'query',
            message: issue.message,
          });
        }
      } else {
        req.query = parsed.data as Request['query'];
      }
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          fieldErrors.push({
            field: issue.path.join('.') || 'body',
            message: issue.message,
          });
        }
      } else {
        req.body = parsed.data;
      }
    }

    if (fieldErrors.length > 0) {
      const summary = fieldErrors[0]?.message || 'Validation failed';
      next(AppError.validation(summary, fieldErrors));
      return;
    }

    next();
  };
}
