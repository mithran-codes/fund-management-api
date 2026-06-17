import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { errorHandler } from '../../../middleware/errorHandler';
import { AppError } from '../../../errors/AppError';

jest.mock('../../../lib/logger', () => ({
  default: {
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
  },
  __esModule: true,
}));

function createMocks() {
  const req = { id: 'test-request-id' } as unknown as Request;
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
  const next: NextFunction = jest.fn();
  return { req, res, next };
}

describe('errorHandler middleware', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('should handle AppError with correct status code and code', () => {
    const { req, res, next } = createMocks();
    const err = new AppError(422, 'UNPROCESSABLE', 'Invalid input');

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'UNPROCESSABLE', message: 'Invalid input' },
    });
  });

  it('should handle AppError.notFound', () => {
    const { req, res, next } = createMocks();
    const err = AppError.notFound('Fund not found');

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'RESOURCE_NOT_FOUND', message: 'Fund not found' },
    });
  });

  it('should handle Prisma P2002 (unique constraint) as 409 CONFLICT', () => {
    const { req, res, next } = createMocks();
    const err = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '5.0.0',
    });

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'CONFLICT', message: 'A record with this value already exists' },
    });
  });

  it('should handle Prisma P2025 (record not found) as 404', () => {
    const { req, res, next } = createMocks();
    const err = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '5.0.0',
    });

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'RESOURCE_NOT_FOUND', message: 'The requested resource was not found' },
    });
  });

  it('should handle other Prisma errors as 500', () => {
    const { req, res, next } = createMocks();
    const err = new Prisma.PrismaClientKnownRequestError('Some other error', {
      code: 'P2003',
      clientVersion: '5.0.0',
    });

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
  });

  it('should return actual error message in non-production environment', () => {
    process.env.NODE_ENV = 'development';
    const { req, res, next } = createMocks();
    const err = new Error('Something broke badly');

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something broke badly' },
    });
  });

  it('should return generic message in production environment', () => {
    process.env.NODE_ENV = 'production';
    const { req, res, next } = createMocks();
    const err = new Error('Sensitive internal details');

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' },
    });
  });

  it('should log the error with request ID', () => {
    const logger = require('../../../lib/logger').default;
    const { req, res, next } = createMocks();
    const err = new Error('test error');

    errorHandler(err, req, res, next);

    expect(logger.error).toHaveBeenCalledWith(
      { err, requestId: 'test-request-id' },
      'Unhandled error',
    );
  });
});
