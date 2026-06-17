import type { Request, NextFunction } from 'express';
import { FundController } from '../../../controllers/FundController';
import type { FundService } from '../../../services/FundService';
import type { Fund } from '@prisma/client';
import { Prisma } from '@prisma/client';

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

function mockReq(overrides: Partial<Request> = {}): Partial<Request> {
  return { params: {}, query: {}, body: {}, headers: {}, id: 'test-req-id', ...overrides };
}

function mockRes() {
  const res: any = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  };
  return res;
}

function createMockService(): jest.Mocked<FundService> {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  } as unknown as jest.Mocked<FundService>;
}

const sampleFund: Fund = {
  id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  name: 'Growth Fund I',
  status: 'Fundraising',
  vintage_year: 2024,
  target_size_usd: new Prisma.Decimal(500_000_000),
  created_at: new Date('2024-01-01'),
};

describe('FundController', () => {
  let service: jest.Mocked<FundService>;
  let controller: FundController;
  let next: NextFunction;

  beforeEach(() => {
    service = createMockService();
    controller = new FundController(service);
    next = jest.fn();
  });

  describe('list', () => {
    it('should return paginated funds with default pagination', async () => {
      const funds = [sampleFund];
      service.findAll.mockResolvedValue({ data: funds, total: 1 });

      const req = mockReq() as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(service.findAll).toHaveBeenCalledWith(0, 20);
      expect(res.json).toHaveBeenCalledWith({
        data: funds,
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          total_pages: 1,
        },
      });
    });

    it('should respect page and limit query parameters', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 50 });

      const req = mockReq({ query: { page: '3', limit: '10' } }) as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(service.findAll).toHaveBeenCalledWith(20, 10);
      expect(res.json).toHaveBeenCalledWith({
        data: [],
        pagination: {
          page: 3,
          limit: 10,
          total: 50,
          total_pages: 5,
        },
      });
    });
  });

  describe('getById', () => {
    it('should return a fund for a valid UUID', async () => {
      service.findById.mockResolvedValue(sampleFund);

      const req = mockReq({ params: { id: sampleFund.id } }) as Request;
      const res = mockRes();

      await controller.getById(req, res, next);

      expect(service.findById).toHaveBeenCalledWith(sampleFund.id);
      expect(res.json).toHaveBeenCalledWith(sampleFund);
    });

    it('should return 400 for an invalid UUID', async () => {
      const req = mockReq({ params: { id: 'not-a-uuid' } }) as Request;
      const res = mockRes();

      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid fund ID format',
        },
      });
      expect(service.findById).not.toHaveBeenCalled();
    });

    it('should return 400 when id param is undefined', async () => {
      const req = mockReq({ params: {} }) as Request;
      const res = mockRes();

      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(service.findById).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('should create a fund and return 201 with Location header', async () => {
      const input = {
        name: 'Growth Fund I',
        status: 'Fundraising',
        vintage_year: 2024,
        target_size_usd: 500_000_000,
      };
      service.create.mockResolvedValue(sampleFund);

      const req = mockReq({ body: input }) as Request;
      const res = mockRes();

      await controller.create(req, res, next);

      expect(service.create).toHaveBeenCalledWith(input);
      expect(res.setHeader).toHaveBeenCalledWith('Location', `/v1/funds/${sampleFund.id}`);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(sampleFund);
    });
  });

  describe('update', () => {
    it('should update a fund and return the result', async () => {
      const body = { id: sampleFund.id, name: 'Updated Fund' };
      const updatedFund = { ...sampleFund, name: 'Updated Fund' };
      service.update.mockResolvedValue(updatedFund);

      const req = mockReq({ body }) as Request;
      const res = mockRes();

      await controller.update(req, res, next);

      expect(service.update).toHaveBeenCalledWith(sampleFund.id, { name: 'Updated Fund' });
      expect(res.json).toHaveBeenCalledWith(updatedFund);
    });
  });
});
