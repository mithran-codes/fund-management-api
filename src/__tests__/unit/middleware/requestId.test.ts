import type { Request, Response, NextFunction } from 'express';
import { requestId } from '../../../middleware/requestId';

jest.mock('uuid', () => ({
  v4: jest.fn(() => 'generated-uuid-1234'),
}));

function createMocks(headers: Record<string, string> = {}) {
  const req = { headers } as unknown as Request;
  const res = {
    setHeader: jest.fn(),
  } as unknown as Response;
  const next: NextFunction = jest.fn();
  return { req, res, next };
}

describe('requestId middleware', () => {
  it('should use existing X-Request-ID header if present', () => {
    const { req, res, next } = createMocks({ 'x-request-id': 'existing-id-999' });

    requestId(req, res, next);

    expect(req.id).toBe('existing-id-999');
    expect(res.setHeader).toHaveBeenCalledWith('X-Request-ID', 'existing-id-999');
  });

  it('should generate a UUID when no X-Request-ID header is present', () => {
    const { req, res, next } = createMocks();

    requestId(req, res, next);

    expect(req.id).toBe('generated-uuid-1234');
    expect(res.setHeader).toHaveBeenCalledWith('X-Request-ID', 'generated-uuid-1234');
  });

  it('should call next()', () => {
    const { req, res, next } = createMocks();

    requestId(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });
});
