jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    fund: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    investor: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
    investment: { findMany: jest.fn(), count: jest.fn(), create: jest.fn(), aggregate: jest.fn() },
    $transaction: jest.fn(),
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

const sampleFund = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Test Fund',
  vintage_year: 2024,
  target_size_usd: '1000000.00',
  status: 'Fundraising',
  created_at: new Date('2024-01-01').toISOString(),
};

describe('Fund endpoints', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /funds', () => {
    it('should return 200 with paginated response', async () => {
      jest.mocked(prisma.fund.findMany).mockResolvedValueOnce([sampleFund] as any);
      jest.mocked(prisma.fund.count).mockResolvedValueOnce(1);

      const res = await request(app).get('/v1/funds');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].name).toBe('Test Fund');
      expect(res.body.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        total_pages: 1,
      });
    });

    it('should pass correct skip/take for page=2&limit=5', async () => {
      jest.mocked(prisma.fund.findMany).mockResolvedValueOnce([] as any);
      jest.mocked(prisma.fund.count).mockResolvedValueOnce(0);

      await request(app).get('/v1/funds?page=2&limit=5');

      expect(prisma.fund.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 5,
          take: 5,
        }),
      );
    });
  });

  describe('GET /funds/:id', () => {
    it('should return 200 with fund when found', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(sampleFund as any);

      const res = await request(app).get(`/v1/funds/${sampleFund.id}`);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Test Fund');
    });

    it('should return 400 for invalid UUID', async () => {
      const res = await request(app).get('/v1/funds/not-a-uuid');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 when fund not found', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(null);

      const res = await request(app).get(`/v1/funds/${sampleFund.id}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });
  });

  describe('POST /funds', () => {
    const validBody = {
      name: 'New Fund',
      vintage_year: 2024,
      target_size_usd: 500000,
      status: 'Fundraising',
    };

    it('should return 201 with Location header when created', async () => {
      const createdFund = { id: sampleFund.id, ...validBody, created_at: new Date().toISOString() };
      jest.mocked(prisma.fund.create).mockResolvedValueOnce(createdFund as any);

      const res = await request(app)
        .post('/v1/funds')
        .set('Content-Type', 'application/json')
        .send(validBody);

      expect(res.status).toBe(201);
      expect(res.headers['location']).toBe(`/v1/funds/${sampleFund.id}`);
      expect(res.body.name).toBe('New Fund');
    });

    it('should return 400 when name is missing', async () => {
      const res = await request(app)
        .post('/v1/funds')
        .set('Content-Type', 'application/json')
        .send({
          vintage_year: 2024,
          target_size_usd: 500000,
          status: 'Fundraising',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toBeDefined();
    });

    it('should return 500 when create throws an unexpected error', async () => {
      jest.mocked(prisma.fund.create).mockRejectedValueOnce(new Error('DB down'));

      const res = await request(app)
        .post('/v1/funds')
        .set('Content-Type', 'application/json')
        .send(validBody);

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    });

    it('should return 415 without Content-Type header', async () => {
      const res = await request(app)
        .post('/v1/funds')
        .set('Content-Type', 'text/plain')
        .send('not json');

      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    });

    it('should return 400 when vintage_year is before 1900', async () => {
      const res = await request(app)
        .post('/v1/funds')
        .set('Content-Type', 'application/json')
        .send({ ...validBody, vintage_year: 1800 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when vintage_year is too far in the future', async () => {
      const res = await request(app)
        .post('/v1/funds')
        .set('Content-Type', 'application/json')
        .send({ ...validBody, vintage_year: new Date().getFullYear() + 11 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when name exceeds 255 characters', async () => {
      const res = await request(app)
        .post('/v1/funds')
        .set('Content-Type', 'application/json')
        .send({ ...validBody, name: 'A'.repeat(256) });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when target_size_usd exceeds maximum', async () => {
      const res = await request(app)
        .post('/v1/funds')
        .set('Content-Type', 'application/json')
        .send({ ...validBody, target_size_usd: 10_000_000_000_000 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /funds', () => {
    const validUpdateBody = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Updated Fund',
      vintage_year: 2025,
      target_size_usd: 2000000,
      status: 'Investing',
    };

    it('should return 200 when fund is updated', async () => {
      const existingFund = { ...sampleFund };
      const updatedFund = { ...validUpdateBody, created_at: sampleFund.created_at };
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(existingFund as any);
      jest.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) =>
        cb({
          $queryRaw: jest.fn().mockResolvedValue([]),
          investment: {
            aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: 0 } }),
          },
          fund: {
            update: jest.fn().mockResolvedValue(updatedFund),
          },
        }),
      );

      const res = await request(app)
        .put('/v1/funds')
        .set('Content-Type', 'application/json')
        .send(validUpdateBody);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Updated Fund');
    });

    it('should return 400 when reducing target_size_usd below committed capital', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(sampleFund as any);
      jest.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) =>
        cb({
          $queryRaw: jest.fn().mockResolvedValue([]),
          investment: {
            aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: 900_000 } }),
          },
          fund: {
            update: jest.fn(),
          },
        }),
      );

      const res = await request(app)
        .put('/v1/funds')
        .set('Content-Type', 'application/json')
        .send({ ...validUpdateBody, target_size_usd: 500_000 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('committed capital');
    });

    it('should return 404 when fund not found for update', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(null);

      const res = await request(app)
        .put('/v1/funds')
        .set('Content-Type', 'application/json')
        .send(validUpdateBody);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });
  });
});
