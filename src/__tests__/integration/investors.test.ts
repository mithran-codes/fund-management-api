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
import { Prisma } from '@prisma/client';

const sampleInvestor = {
  id: '660e8400-e29b-41d4-a716-446655440001',
  name: 'John Doe',
  investor_type: 'Individual',
  email: 'john@example.com',
  created_at: new Date('2024-01-01').toISOString(),
};

describe('Investor endpoints', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /investors', () => {
    it('should return 200 with paginated response', async () => {
      jest.mocked(prisma.investor.findMany).mockResolvedValueOnce([sampleInvestor] as any);
      jest.mocked(prisma.investor.count).mockResolvedValueOnce(1);

      const res = await request(app).get('/v1/investors');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].name).toBe('John Doe');
      expect(res.body.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        total_pages: 1,
      });
    });
  });

  describe('POST /investors', () => {
    const validBody = {
      name: 'Jane Smith',
      investor_type: 'Individual',
      email: 'jane@example.com',
    };

    it('should return 201 with Location header when created', async () => {
      const createdInvestor = {
        id: sampleInvestor.id,
        ...validBody,
        created_at: new Date().toISOString(),
      };
      jest.mocked(prisma.investor.create).mockResolvedValueOnce(createdInvestor as any);

      const res = await request(app)
        .post('/v1/investors')
        .set('Content-Type', 'application/json')
        .send(validBody);

      expect(res.status).toBe(201);
      expect(res.headers['location']).toBe(`/v1/investors/${sampleInvestor.id}`);
      expect(res.body.name).toBe('Jane Smith');
    });

    it('should return 400 for invalid email', async () => {
      const res = await request(app)
        .post('/v1/investors')
        .set('Content-Type', 'application/json')
        .send({
          name: 'Jane Smith',
          investor_type: 'Individual',
          email: 'not-an-email',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when name exceeds 255 characters', async () => {
      const res = await request(app)
        .post('/v1/investors')
        .set('Content-Type', 'application/json')
        .send({ ...validBody, name: 'A'.repeat(256) });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when email exceeds 255 characters', async () => {
      const res = await request(app)
        .post('/v1/investors')
        .set('Content-Type', 'application/json')
        .send({ ...validBody, email: 'a'.repeat(244) + '@example.com' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 409 for duplicate email', async () => {
      const p2002Error = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '5.0.0',
        meta: {},
      });
      jest.mocked(prisma.investor.create).mockRejectedValueOnce(p2002Error);

      const res = await request(app)
        .post('/v1/investors')
        .set('Content-Type', 'application/json')
        .send(validBody);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('should return 415 without proper Content-Type', async () => {
      const res = await request(app)
        .post('/v1/investors')
        .set('Content-Type', 'text/plain')
        .send('not json');

      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    });
  });
});
