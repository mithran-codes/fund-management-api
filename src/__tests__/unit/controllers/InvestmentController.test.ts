import type { Request, NextFunction } from 'express';
import { InvestmentController } from '../../../controllers/InvestmentController';
import type { InvestmentService } from '../../../services/InvestmentService';
import type { Investment } from '@prisma/client';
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

function createMockService(): jest.Mocked<InvestmentService> {
  return {
    findByFund: jest.fn(),
    create: jest.fn(),
  } as unknown as jest.Mocked<InvestmentService>;
}

const fundId = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const investorId = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';

const sampleInvestment: Investment = {
  id: 'c3d4e5f6-a7b8-4c9d-ae1f-2a3b4c5d6e7f',
  fund_id: fundId,
  investor_id: investorId,
  amount_usd: new Prisma.Decimal(1_000_000),
  investment_date: new Date('2024-06-15'),
};

describe('InvestmentController', () => {
  let service: jest.Mocked<InvestmentService>;
  let controller: InvestmentController;
  let next: NextFunction;

  beforeEach(() => {
    service = createMockService();
    controller = new InvestmentController(service);
    next = jest.fn();
  });

  describe('list', () => {
    it('should return paginated investments for a valid fund UUID', async () => {
      const investments = [sampleInvestment];
      service.findByFund.mockResolvedValue({ data: investments, total: 1 });

      const req = mockReq({ params: { fund_id: fundId } }) as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(service.findByFund).toHaveBeenCalledWith(fundId, 0, 20);
      expect(res.json).toHaveBeenCalledWith({
        data: investments,
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          total_pages: 1,
        },
      });
    });

    it('should respect page and limit query parameters', async () => {
      service.findByFund.mockResolvedValue({ data: [], total: 100 });

      const req = mockReq({
        params: { fund_id: fundId },
        query: { page: '5', limit: '10' },
      }) as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(service.findByFund).toHaveBeenCalledWith(fundId, 40, 10);
    });

    it('should return 400 for an invalid fund UUID', async () => {
      const req = mockReq({ params: { fund_id: 'not-a-uuid' } }) as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid fund ID format',
        },
      });
      expect(service.findByFund).not.toHaveBeenCalled();
    });

    it('should return 400 when fund_id param is missing', async () => {
      const req = mockReq({ params: {} }) as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid fund ID format',
        },
      });
      expect(service.findByFund).not.toHaveBeenCalled();
    });

    it('should return 400 when fund_id param is not a string', async () => {
      const req = mockReq({ params: { fund_id: 123 as any } }) as Request;
      const res = mockRes();

      await controller.list(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(service.findByFund).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('should create an investment and return 201 with Location header', async () => {
      const input = {
        investor_id: investorId,
        amount_usd: 1_000_000,
        investment_date: '2024-06-15',
      };
      service.create.mockResolvedValue(sampleInvestment);

      const req = mockReq({ params: { fund_id: fundId }, body: input }) as Request;
      const res = mockRes();

      await controller.create(req, res, next);

      expect(service.create).toHaveBeenCalledWith(fundId, input);
      expect(res.setHeader).toHaveBeenCalledWith('Location', `/v1/funds/${fundId}/investments`);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(sampleInvestment);
    });

    it('should return 400 for an invalid fund UUID on create', async () => {
      const req = mockReq({
        params: { fund_id: 'bad-id' },
        body: { investor_id: investorId, amount_usd: 1_000_000, investment_date: '2024-06-15' },
      }) as Request;
      const res = mockRes();

      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid fund ID format',
        },
      });
      expect(service.create).not.toHaveBeenCalled();
    });

    it('should return 400 when fund_id param is missing on create', async () => {
      const req = mockReq({
        params: {},
        body: { investor_id: investorId, amount_usd: 1_000_000, investment_date: '2024-06-15' },
      }) as Request;
      const res = mockRes();

      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(service.create).not.toHaveBeenCalled();
    });
  });
});
