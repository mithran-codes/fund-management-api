import { InvestmentRepository } from '../../../repositories/InvestmentRepository';
import { AppError } from '../../../errors/AppError';
import type { Investment, PrismaClient } from '@prisma/client';
import { Prisma } from '@prisma/client';

function createMockPrisma() {
  return {
    investment: {
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  } as unknown as PrismaClient;
}

const fundId = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

const sampleInvestment: Investment = {
  id: 'c3d4e5f6-a7b8-4c9d-ae1f-2a3b4c5d6e7f',
  fund_id: fundId,
  investor_id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
  amount_usd: new Prisma.Decimal(1_000_000),
  investment_date: new Date('2024-06-15'),
};

describe('InvestmentRepository', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let repo: InvestmentRepository;

  beforeEach(() => {
    prisma = createMockPrisma();
    repo = new InvestmentRepository(prisma);
  });

  describe('findByFund', () => {
    it('should return paginated investments for a fund with total count', async () => {
      const investments = [sampleInvestment];
      (prisma.investment.findMany as jest.Mock).mockResolvedValue(investments);
      (prisma.investment.count as jest.Mock).mockResolvedValue(1);

      const result = await repo.findByFund(fundId, 0, 20);

      expect(result).toEqual({ data: investments, total: 1 });
      expect(prisma.investment.findMany).toHaveBeenCalledWith({
        where: { fund_id: fundId },
        orderBy: { investment_date: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(prisma.investment.count).toHaveBeenCalledWith({
        where: { fund_id: fundId },
      });
    });

    it('should pass skip and take values correctly', async () => {
      (prisma.investment.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.investment.count as jest.Mock).mockResolvedValue(0);

      await repo.findByFund(fundId, 60, 15);

      expect(prisma.investment.findMany).toHaveBeenCalledWith({
        where: { fund_id: fundId },
        orderBy: { investment_date: 'desc' },
        skip: 60,
        take: 15,
      });
    });

    it('should execute findMany and count in parallel', async () => {
      const callOrder: string[] = [];
      (prisma.investment.findMany as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            callOrder.push('findMany');
            resolve([]);
          }),
      );
      (prisma.investment.count as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            callOrder.push('count');
            resolve(0);
          }),
      );

      await repo.findByFund(fundId, 0, 20);

      expect(callOrder).toContain('findMany');
      expect(callOrder).toContain('count');
    });

    it('should return empty data when no investments exist for the fund', async () => {
      (prisma.investment.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.investment.count as jest.Mock).mockResolvedValue(0);

      const result = await repo.findByFund(fundId, 0, 20);

      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('sumCommittedCapital', () => {
    it('should return the sum of all investment amounts for a fund', async () => {
      (prisma.investment.aggregate as jest.Mock).mockResolvedValue({
        _sum: { amount_usd: new Prisma.Decimal(5_000_000) },
      });

      const result = await repo.sumCommittedCapital(fundId);

      expect(result).toBe(5_000_000);
      expect(prisma.investment.aggregate).toHaveBeenCalledWith({
        where: { fund_id: fundId },
        _sum: { amount_usd: true },
      });
    });

    it('should return 0 when no investments exist for the fund', async () => {
      (prisma.investment.aggregate as jest.Mock).mockResolvedValue({
        _sum: { amount_usd: null },
      });

      const result = await repo.sumCommittedCapital(fundId);

      expect(result).toBe(0);
    });
  });

  describe('createWithCapacityCheck', () => {
    const input = {
      fund_id: fundId,
      investor_id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
      amount_usd: 1_000_000,
      investment_date: new Date('2024-06-15'),
    };

    it('should create investment within a transaction when capacity allows', async () => {
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
        investment: {
          aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: new Prisma.Decimal(0) } }),
          create: jest.fn().mockResolvedValue(sampleInvestment),
        },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb: any) => cb(mockTx));

      const result = await repo.createWithCapacityCheck(input, 500_000_000);

      expect(result).toEqual(sampleInvestment);
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(mockTx.$queryRaw).toHaveBeenCalled();
      expect(mockTx.investment.aggregate).toHaveBeenCalledWith({
        where: { fund_id: fundId },
        _sum: { amount_usd: true },
      });
      expect(mockTx.investment.create).toHaveBeenCalledWith({ data: input });
    });

    it('should handle null aggregate sum (no existing investments)', async () => {
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
        investment: {
          aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: null } }),
          create: jest.fn().mockResolvedValue(sampleInvestment),
        },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb: any) => cb(mockTx));

      const result = await repo.createWithCapacityCheck(input, 500_000_000);

      expect(result).toEqual(sampleInvestment);
    });

    it('should throw validation error when capacity would be exceeded', async () => {
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
        investment: {
          aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: new Prisma.Decimal(499_500_000) } }),
          create: jest.fn(),
        },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb: any) => cb(mockTx));

      await expect(repo.createWithCapacityCheck(input, 500_000_000)).rejects.toThrow(AppError);
      await expect(repo.createWithCapacityCheck(input, 500_000_000)).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });

      expect(mockTx.investment.create).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('should create and return a new investment', async () => {
      const input = {
        fund_id: fundId,
        investor_id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
        amount_usd: 1_000_000,
        investment_date: new Date('2024-06-15'),
      };
      (prisma.investment.create as jest.Mock).mockResolvedValue(sampleInvestment);

      const result = await repo.create(input);

      expect(result).toEqual(sampleInvestment);
      expect(prisma.investment.create).toHaveBeenCalledWith({ data: input });
    });
  });
});
