import type { Request, Response, NextFunction } from 'express';
import { requireJson } from '../../../middleware/contentType';

function createMocks(method: string, contentType?: string) {
  const headers: Record<string, string> = {};
  if (contentType !== undefined) {
    headers['content-type'] = contentType;
  }

  const req = { method, headers } as unknown as Request;
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
  const next: NextFunction = jest.fn();
  return { req, res, next };
}

describe('requireJson middleware', () => {
  describe.each(['POST', 'PUT', 'PATCH'])('%s requests', (method) => {
    it('should return 415 when Content-Type is missing', () => {
      const { req, res, next } = createMocks(method);

      requireJson(req, res, next);

      expect(res.status).toHaveBeenCalledWith(415);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Content-Type must be application/json',
        },
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 415 when Content-Type is not application/json', () => {
      const { req, res, next } = createMocks(method, 'text/plain');

      requireJson(req, res, next);

      expect(res.status).toHaveBeenCalledWith(415);
      expect(next).not.toHaveBeenCalled();
    });

    it('should call next when Content-Type is application/json', () => {
      const { req, res, next } = createMocks(method, 'application/json');

      requireJson(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should call next when Content-Type includes application/json with charset', () => {
      const { req, res, next } = createMocks(method, 'application/json; charset=utf-8');

      requireJson(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('GET requests', () => {
    it('should call next regardless of Content-Type', () => {
      const { req, res, next } = createMocks('GET');

      requireJson(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('DELETE requests', () => {
    it('should call next regardless of Content-Type', () => {
      const { req, res, next } = createMocks('DELETE');

      requireJson(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });
  });
});
