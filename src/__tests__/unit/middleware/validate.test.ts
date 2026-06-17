import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../../../middleware/validate';

function createMocks(body: unknown) {
  const req = { body } as unknown as Request;
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
  const next: NextFunction = jest.fn();
  return { req, res, next };
}

const testSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  age: z.number().int().positive('Age must be positive'),
});

describe('validate middleware', () => {
  it('should call next with parsed data when body is valid', () => {
    const { req, res, next } = createMocks({ name: 'Alice', age: 30 });
    const middleware = validate(testSchema);

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.body).toEqual({ name: 'Alice', age: 30 });
    expect(res.status).not.toHaveBeenCalled();
  });

  it('should strip unknown fields from body', () => {
    const { req, res, next } = createMocks({ name: 'Bob', age: 25, extra: 'field' });
    const middleware = validate(testSchema);

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.body).toEqual({ name: 'Bob', age: 25 });
    expect(req.body).not.toHaveProperty('extra');
  });

  it('should return 400 with validation details when body is invalid', () => {
    const { req, res, next } = createMocks({ name: '', age: -5 });
    const middleware = validate(testSchema);

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request body validation failed',
        details: expect.arrayContaining([
          expect.objectContaining({ field: 'name' }),
          expect.objectContaining({ field: 'age' }),
        ]),
      },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('should return field path for nested validation errors', () => {
    const nestedSchema = z.object({
      address: z.object({
        city: z.string().min(1, 'City is required'),
      }),
    });
    const { req, res, next } = createMocks({ address: { city: '' } });
    const middleware = validate(nestedSchema);

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request body validation failed',
        details: [
          { field: 'address.city', message: expect.any(String) },
        ],
      },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 400 when body is missing required fields', () => {
    const { req, res, next } = createMocks({});
    const middleware = validate(testSchema);

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
