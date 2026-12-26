import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';
import { logger } from '../config/logger';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      ...(err.details ? { errors: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      errors: err.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field';
      return res.status(409).json({
        success: false,
        message: `A record with this ${target} already exists.`,
        code: 'UNIQUE_CONSTRAINT',
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Requested record was not found.',
        code: 'NOT_FOUND',
      });
    }
    if (err.code === 'P2003') {
      return res.status(409).json({
        success: false,
        message: 'Cannot complete operation because this record is referenced by other data.',
        code: 'FOREIGN_KEY_CONSTRAINT',
      });
    }
  }

  const errorObj = err instanceof Error ? err : new Error('Unknown error');
  logger.error('Unhandled request error', {
    method: req.method,
    path: req.originalUrl,
    message: errorObj.message,
    stack: env.isProd ? undefined : errorObj.stack,
  });

  return res.status(500).json({
    success: false,
    message: env.isProd ? 'An unexpected error occurred.' : errorObj.message,
    code: 'INTERNAL_ERROR',
  });
}
