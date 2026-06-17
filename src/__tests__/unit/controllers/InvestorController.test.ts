import type { Request, NextFunction } from 'express';
import { InvestorController } from '../../../controllers/InvestorController';
import type { InvestorService } from '../../../services/InvestorService';
import type { Investor } from '@prisma/client';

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

function createMockService(): jest.Mocked<InvestorService> {
  return {
    findAll: jest.fn(),
    create: jest.fn(),
  } as unknown as jest.Mocked<InvestorService>;
}

const sampleInvestor: Investor = {
  id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
  name: 'John Doe',
  email: 'john@example.com',
  investor_type: 'Individual',
  created_at: new Date('2024-01-01'),
};

describe('InvestorController', () => {
  let service: jest.Mocked<InvestorService>;
  let controller: InvestorController;
  let next: NextFunction;

  beforeEach(() => {
    service = createMockService();
    controller = new InvestorController(service);
    next = jest.fn();
  });

  describe('list', () => {
    it('should return paginated investors with default pagination', async () => {
      const investors = [sampleInvestor];
      service.findAll.mockResolvedValue({ data: investors, total: 1 });

      const req = mockReq() as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(service.findAll).toHaveBeenCalledWith(0, 20);
      expect(res.json).toHaveBeenCalledWith({
        data: investors,
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          total_pages: 1,
        },
      });
    });

    it('should respect page and limit query parameters', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 30 });

      const req = mockReq({ query: { page: '2', limit: '15' } }) as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(service.findAll).toHaveBeenCalledWith(15, 15);
      expect(res.json).toHaveBeenCalledWith({
        data: [],
        pagination: {
          page: 2,
          limit: 15,
          total: 30,
          total_pages: 2,
        },
      });
    });
  });

  describe('create', () => {
    it('should create an investor and return 201 with Location header', async () => {
      const input = {
        name: 'John Doe',
        email: 'john@example.com',
        investor_type: 'Individual',
      };
      service.create.mockResolvedValue(sampleInvestor);

      const req = mockReq({ body: input }) as Request;
      const res = mockRes();

      await controller.create(req, res, next);

      expect(service.create).toHaveBeenCalledWith(input);
      expect(res.setHeader).toHaveBeenCalledWith('Location', `/v1/investors/${sampleInvestor.id}`);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(sampleInvestor);
    });
  });
});
