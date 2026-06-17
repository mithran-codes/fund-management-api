import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { AppError } from '../errors/AppError';
import logger from '../lib/logger';

export const errorHandler: ErrorRequestHandler = (err: Error, req, res, _next) => {
  logger.error({ err, requestId: req.id }, 'Unhandled error');

  // Typed application errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  // Prisma known errors (fallback for uncaught DB errors)
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'A record with this value already exists',
        },
      });
      return;
    }

    if (err.code === 'P2025') {
      res.status(404).json({
        error: {
          code: 'RESOURCE_NOT_FOUND',
          message: 'The requested resource was not found',
        },
      });
      return;
    }
  }

  // Unknown errors
  const message =
    process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message;

  res.status(500).json({
    error: { code: 'INTERNAL_SERVER_ERROR', message },
  });
};
