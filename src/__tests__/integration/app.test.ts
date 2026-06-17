jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    fund: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    investor: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
    investment: { findMany: jest.fn(), count: jest.fn(), create: jest.fn() },
    $queryRaw: jest.fn(),
    $disconnect: jest.fn(),
  },
}));

jest.mock('../../lib/redis', () => ({
  redisClient: null,
  disconnectRedis: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import request from 'supertest';
import app from '../../app';
import prisma from '../../lib/prisma';

describe('App-level endpoints', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /health', () => {
    it('should return 200 with status ok', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
    });
  });

  describe('GET /ready', () => {
    it('should return 200 when database is connected', async () => {
      jest.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ '?column?': 1 }]);

      const res = await request(app).get('/ready');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', database: 'connected' });
    });

    it('should return 503 when database is disconnected', async () => {
      jest.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error('Connection refused'));

      const res = await request(app).get('/ready');

      expect(res.status).toBe(503);
      expect(res.body).toEqual({ status: 'error', database: 'disconnected' });
    });
  });

  describe('405 Method Not Allowed', () => {
    it('DELETE /v1/funds should return 405 with correct Allow header', async () => {
      const res = await request(app).delete('/v1/funds');

      expect(res.status).toBe(405);
      expect(res.headers['allow']).toBe('GET, POST, PUT');
      expect(res.body.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('DELETE /v1/funds/:id should return 405 with correct Allow header', async () => {
      const res = await request(app).delete('/v1/funds/550e8400-e29b-41d4-a716-446655440000');

      expect(res.status).toBe(405);
      expect(res.headers['allow']).toBe('GET');
      expect(res.body.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('DELETE /v1/investors should return 405 with correct Allow header', async () => {
      const res = await request(app).delete('/v1/investors');

      expect(res.status).toBe(405);
      expect(res.headers['allow']).toBe('GET, POST');
      expect(res.body.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('DELETE /v1/funds/:fund_id/investments should return 405 with correct Allow header', async () => {
      const res = await request(app).delete(
        '/v1/funds/550e8400-e29b-41d4-a716-446655440000/investments',
      );

      expect(res.status).toBe(405);
      expect(res.headers['allow']).toBe('GET, POST');
      expect(res.body.error.code).toBe('METHOD_NOT_ALLOWED');
    });
  });

  describe('404 Not Found', () => {
    it('GET /nonexistent should return 404 RESOURCE_NOT_FOUND', async () => {
      const res = await request(app).get('/nonexistent');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
      expect(res.body.error.message).toBe('The requested endpoint does not exist');
    });
  });

  describe('CORS with ALLOWED_ORIGINS', () => {
    it('should use ALLOWED_ORIGINS env var when set', async () => {
      const originalEnv = process.env.ALLOWED_ORIGINS;
      process.env.ALLOWED_ORIGINS = 'https://example.com,https://other.com';

      let testApp: typeof app | undefined;
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        testApp = require('../../app').default;
      });

      const res = await request(testApp as typeof app).get('/health');
      expect(res.status).toBe(200);

      process.env.ALLOWED_ORIGINS = originalEnv;
    });
  });

  describe('X-Request-ID header', () => {
    it('every response should have X-Request-ID header', async () => {
      const res = await request(app).get('/health');

      expect(res.headers['x-request-id']).toBeDefined();
      expect(typeof res.headers['x-request-id']).toBe('string');
    });

    it('provided X-Request-ID should be echoed back', async () => {
      const customId = 'my-custom-request-id-123';
      const res = await request(app).get('/health').set('X-Request-ID', customId);

      expect(res.headers['x-request-id']).toBe(customId);
    });
  });
});
