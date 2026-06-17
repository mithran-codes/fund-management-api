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

const validFundId = '550e8400-e29b-41d4-a716-446655440000';
const validInvestorId = '660e8400-e29b-41d4-a716-446655440001';

const sampleFund = {
  id: validFundId,
  name: 'Test Fund',
  vintage_year: 2024,
  target_size_usd: '1000000.00',
  status: 'Fundraising',
  created_at: new Date('2024-01-01').toISOString(),
};

const sampleInvestor = {
  id: validInvestorId,
  name: 'John Doe',
  investor_type: 'Individual',
  email: 'john@example.com',
  created_at: new Date('2024-01-01').toISOString(),
};

const sampleInvestment = {
  id: '770e8400-e29b-41d4-a716-446655440002',
  fund_id: validFundId,
  investor_id: validInvestorId,
  amount_usd: '50000.00',
  investment_date: '2024-06-15',
};

describe('Investment endpoints', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /funds/:fund_id/investments', () => {
    it('should return 200 with paginated investments when fund exists', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(sampleFund as any);
      jest.mocked(prisma.investment.findMany).mockResolvedValueOnce([sampleInvestment] as any);
      jest.mocked(prisma.investment.count).mockResolvedValueOnce(1);

      const res = await request(app).get(`/v1/funds/${validFundId}/investments`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].fund_id).toBe(validFundId);
      expect(res.body.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        total_pages: 1,
      });
    });

    it('should return 400 for invalid fund UUID', async () => {
      const res = await request(app).get('/v1/funds/invalid-uuid/investments');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 when fund not found', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(null);

      const res = await request(app).get(`/v1/funds/${validFundId}/investments`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });
  });

  describe('POST /funds/:fund_id/investments', () => {
    const validBody = {
      investor_id: validInvestorId,
      amount_usd: 50000,
      investment_date: '2024-06-15',
    };

    it('should return 201 when investment is created', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(sampleFund as any);
      jest.mocked(prisma.investor.findUnique).mockResolvedValueOnce(sampleInvestor as any);
      jest.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) =>
        cb({
          $queryRaw: jest.fn().mockResolvedValue([]),
          investment: {
            aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: 0 } }),
            create: jest.fn().mockResolvedValue(sampleInvestment),
          },
        }),
      );

      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send(validBody);

      expect(res.status).toBe(201);
      expect(res.headers['location']).toBe(`/v1/funds/${validFundId}/investments`);
      expect(res.body.fund_id).toBe(validFundId);
    });

    it('should return 404 when fund not found', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(null);

      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send(validBody);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });

    it('should return 404 when investor not found', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(sampleFund as any);
      jest.mocked(prisma.investor.findUnique).mockResolvedValueOnce(null);

      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send(validBody);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });

    it('should return 400 when investment_date is an invalid calendar date', async () => {
      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send({ ...validBody, investment_date: '2024-02-30' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when investment_date is in the future', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);
      const futureDateStr = futureDate.toISOString().split('T')[0];

      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send({ ...validBody, investment_date: futureDateStr });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when amount_usd exceeds maximum', async () => {
      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send({ ...validBody, amount_usd: 10_000_000_000_000 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when amount exceeds fund target size', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(sampleFund as any);
      jest.mocked(prisma.investor.findUnique).mockResolvedValueOnce(sampleInvestor as any);

      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send({ ...validBody, amount_usd: 2_000_000 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('exceeds fund target size');
    });

    it('should return 400 when total committed capital would exceed fund target', async () => {
      jest.mocked(prisma.fund.findUnique).mockResolvedValueOnce(sampleFund as any);
      jest.mocked(prisma.investor.findUnique).mockResolvedValueOnce(sampleInvestor as any);
      jest.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) =>
        cb({
          $queryRaw: jest.fn().mockResolvedValue([]),
          investment: {
            aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: 950_000 } }),
            create: jest.fn(),
          },
        }),
      );

      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send({ ...validBody, amount_usd: 100_000 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('remaining capacity');
    });

    it('should return 400 with invalid body', async () => {
      const res = await request(app)
        .post(`/v1/funds/${validFundId}/investments`)
        .set('Content-Type', 'application/json')
        .send({
          amount_usd: -100,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
