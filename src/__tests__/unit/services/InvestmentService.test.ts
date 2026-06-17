import { InvestmentService } from '../../../services/InvestmentService';
import { AppError } from '../../../errors/AppError';
import type { IInvestmentRepository } from '../../../repositories/interfaces/IInvestmentRepository';
import type { IFundRepository } from '../../../repositories/interfaces/IFundRepository';
import type { IInvestorRepository } from '../../../repositories/interfaces/IInvestorRepository';
import type { Fund, Investor, Investment } from '@prisma/client';
import { Prisma } from '@prisma/client';

function createMockInvestmentRepo(): jest.Mocked<IInvestmentRepository> {
  return {
    findByFund: jest.fn(),
    sumCommittedCapital: jest.fn(),
    create: jest.fn(),
    createWithCapacityCheck: jest.fn(),
  };
}

function createMockFundRepo(): jest.Mocked<IFundRepository> {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateWithCommittedCapitalCheck: jest.fn(),
  };
}

function createMockInvestorRepo(): jest.Mocked<IInvestorRepository> {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
  };
}

const fundId = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const investorId = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';

const sampleFund: Fund = {
  id: fundId,
  name: 'Growth Fund I',
  status: 'Fundraising',
  vintage_year: 2024,
  target_size_usd: new Prisma.Decimal(500_000_000),
  created_at: new Date('2024-01-01'),
};

const sampleInvestor: Investor = {
  id: investorId,
  name: 'John Doe',
  email: 'john@example.com',
  investor_type: 'Individual',
  created_at: new Date('2024-01-01'),
};

const sampleInvestment: Investment = {
  id: 'c3d4e5f6-a7b8-4c9d-ae1f-2a3b4c5d6e7f',
  fund_id: fundId,
  investor_id: investorId,
  amount_usd: new Prisma.Decimal(1_000_000),
  investment_date: new Date('2024-06-15'),
};

describe('InvestmentService', () => {
  let investmentRepo: jest.Mocked<IInvestmentRepository>;
  let fundRepo: jest.Mocked<IFundRepository>;
  let investorRepo: jest.Mocked<IInvestorRepository>;
  let service: InvestmentService;

  beforeEach(() => {
    investmentRepo = createMockInvestmentRepo();
    fundRepo = createMockFundRepo();
    investorRepo = createMockInvestorRepo();
    service = new InvestmentService(investmentRepo, fundRepo, investorRepo);
  });

  describe('findByFund', () => {
    it('should return investments when fund exists', async () => {
      const expected = { data: [sampleInvestment], total: 1 };
      fundRepo.findById.mockResolvedValue(sampleFund);
      investmentRepo.findByFund.mockResolvedValue(expected);

      const result = await service.findByFund(fundId, 0, 20);

      expect(result).toEqual(expected);
      expect(fundRepo.findById).toHaveBeenCalledWith(fundId);
      expect(investmentRepo.findByFund).toHaveBeenCalledWith(fundId, 0, 20);
    });

    it('should throw AppError.notFound when fund does not exist', async () => {
      fundRepo.findById.mockResolvedValue(null);

      await expect(service.findByFund('nonexistent', 0, 20)).rejects.toThrow(AppError);
      await expect(service.findByFund('nonexistent', 0, 20)).rejects.toMatchObject({
        statusCode: 404,
        code: 'RESOURCE_NOT_FOUND',
        message: 'Fund with id nonexistent not found',
      });
    });

    it('should not call investmentRepo.findByFund when fund does not exist', async () => {
      fundRepo.findById.mockResolvedValue(null);

      await expect(service.findByFund('nonexistent', 0, 20)).rejects.toThrow();

      expect(investmentRepo.findByFund).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    const createData = {
      investor_id: investorId,
      amount_usd: 1_000_000,
      investment_date: '2024-06-15',
    };

    it('should create an investment when fund and investor exist', async () => {
      fundRepo.findById.mockResolvedValue(sampleFund);
      investorRepo.findById.mockResolvedValue(sampleInvestor);
      investmentRepo.createWithCapacityCheck.mockResolvedValue(sampleInvestment);

      const result = await service.create(fundId, createData);

      expect(result).toEqual(sampleInvestment);
      expect(fundRepo.findById).toHaveBeenCalledWith(fundId);
      expect(investorRepo.findById).toHaveBeenCalledWith(investorId);
      expect(investmentRepo.createWithCapacityCheck).toHaveBeenCalledWith(
        {
          fund_id: fundId,
          investor_id: investorId,
          amount_usd: 1_000_000,
          investment_date: new Date('2024-06-15'),
        },
        500_000_000,
      );
    });

    it('should throw AppError.notFound when fund does not exist', async () => {
      fundRepo.findById.mockResolvedValue(null);

      await expect(service.create('nonexistent', createData)).rejects.toThrow(AppError);
      await expect(service.create('nonexistent', createData)).rejects.toMatchObject({
        statusCode: 404,
        message: 'Fund with id nonexistent not found',
      });
    });

    it('should throw AppError.notFound when investor does not exist', async () => {
      fundRepo.findById.mockResolvedValue(sampleFund);
      investorRepo.findById.mockResolvedValue(null);

      await expect(service.create(fundId, createData)).rejects.toThrow(AppError);
      await expect(service.create(fundId, createData)).rejects.toMatchObject({
        statusCode: 404,
        message: `Investor with id ${investorId} not found`,
      });
    });

    it('should not check investor existence when fund does not exist', async () => {
      fundRepo.findById.mockResolvedValue(null);

      await expect(service.create('nonexistent', createData)).rejects.toThrow();

      expect(investorRepo.findById).not.toHaveBeenCalled();
    });

    it('should throw validation error when amount exceeds fund target size', async () => {
      fundRepo.findById.mockResolvedValue(sampleFund);
      investorRepo.findById.mockResolvedValue(sampleInvestor);

      await expect(
        service.create(fundId, { ...createData, amount_usd: 600_000_000 }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Investment amount exceeds fund target size',
      });

      expect(investmentRepo.create).not.toHaveBeenCalled();
    });

    it('should propagate validation error from createWithCapacityCheck', async () => {
      fundRepo.findById.mockResolvedValue(sampleFund);
      investorRepo.findById.mockResolvedValue(sampleInvestor);
      investmentRepo.createWithCapacityCheck.mockRejectedValue(
        AppError.validation("Investment would exceed fund's remaining capacity. Available: 500000"),
      );

      await expect(
        service.create(fundId, { ...createData, amount_usd: 1_000_000 }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('should not create investment when investor does not exist', async () => {
      fundRepo.findById.mockResolvedValue(sampleFund);
      investorRepo.findById.mockResolvedValue(null);

      await expect(service.create(fundId, createData)).rejects.toThrow();

      expect(investmentRepo.create).not.toHaveBeenCalled();
    });
  });
});
