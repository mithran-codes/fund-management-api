import { FundRepository } from '../../../repositories/FundRepository';
import { AppError } from '../../../errors/AppError';
import type { Fund, PrismaClient } from '@prisma/client';
import { Prisma } from '@prisma/client';

function createMockPrisma() {
  return {
    fund: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  } as unknown as PrismaClient;
}

const sampleFund: Fund = {
  id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  name: 'Growth Fund I',
  status: 'Fundraising',
  vintage_year: 2024,
  target_size_usd: new Prisma.Decimal(500_000_000),
  created_at: new Date('2024-01-01'),
};

describe('FundRepository', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let repo: FundRepository;

  beforeEach(() => {
    prisma = createMockPrisma();
    repo = new FundRepository(prisma);
  });

  describe('findAll', () => {
    it('should return paginated funds with total count', async () => {
      const funds = [sampleFund];
      (prisma.fund.findMany as jest.Mock).mockResolvedValue(funds);
      (prisma.fund.count as jest.Mock).mockResolvedValue(1);

      const result = await repo.findAll(0, 20);

      expect(result).toEqual({ data: funds, total: 1 });
      expect(prisma.fund.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(prisma.fund.count).toHaveBeenCalled();
    });

    it('should pass skip and take values correctly', async () => {
      (prisma.fund.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.fund.count as jest.Mock).mockResolvedValue(0);

      await repo.findAll(40, 10);

      expect(prisma.fund.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        skip: 40,
        take: 10,
      });
    });

    it('should execute findMany and count in parallel', async () => {
      const callOrder: string[] = [];
      (prisma.fund.findMany as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            callOrder.push('findMany');
            resolve([]);
          }),
      );
      (prisma.fund.count as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            callOrder.push('count');
            resolve(0);
          }),
      );

      await repo.findAll(0, 20);

      expect(callOrder).toContain('findMany');
      expect(callOrder).toContain('count');
    });
  });

  describe('findById', () => {
    it('should return a fund when found', async () => {
      (prisma.fund.findUnique as jest.Mock).mockResolvedValue(sampleFund);

      const result = await repo.findById(sampleFund.id);

      expect(result).toEqual(sampleFund);
      expect(prisma.fund.findUnique).toHaveBeenCalledWith({
        where: { id: sampleFund.id },
      });
    });

    it('should return null when fund is not found', async () => {
      (prisma.fund.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await repo.findById('nonexistent-id');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create and return a new fund', async () => {
      const input = {
        name: 'Growth Fund I',
        status: 'Fundraising' as const,
        vintage_year: 2024,
        target_size_usd: 500_000_000,
      };
      (prisma.fund.create as jest.Mock).mockResolvedValue(sampleFund);

      const result = await repo.create(input);

      expect(result).toEqual(sampleFund);
      expect(prisma.fund.create).toHaveBeenCalledWith({ data: input });
    });
  });

  describe('update', () => {
    it('should update and return the fund', async () => {
      const updateData = { name: 'Updated Fund' };
      const updatedFund = { ...sampleFund, name: 'Updated Fund' };
      (prisma.fund.update as jest.Mock).mockResolvedValue(updatedFund);

      const result = await repo.update(sampleFund.id, updateData);

      expect(result).toEqual(updatedFund);
      expect(prisma.fund.update).toHaveBeenCalledWith({
        where: { id: sampleFund.id },
        data: updateData,
      });
    });
  });

  describe('updateWithCommittedCapitalCheck', () => {
    const updateData = { target_size_usd: 200_000_000 };

    it('should update fund within a transaction when committed capital allows', async () => {
      const updatedFund = { ...sampleFund, target_size_usd: new Prisma.Decimal(200_000_000) };
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
        investment: {
          aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: new Prisma.Decimal(100_000_000) } }),
        },
        fund: {
          update: jest.fn().mockResolvedValue(updatedFund),
        },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb: any) => cb(mockTx));

      const result = await repo.updateWithCommittedCapitalCheck(sampleFund.id, updateData);

      expect(result).toEqual(updatedFund);
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(mockTx.$queryRaw).toHaveBeenCalled();
      expect(mockTx.fund.update).toHaveBeenCalledWith({
        where: { id: sampleFund.id },
        data: updateData,
      });
    });

    it('should handle null aggregate sum (no existing investments)', async () => {
      const updatedFund = { ...sampleFund, target_size_usd: new Prisma.Decimal(200_000_000) };
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
        investment: {
          aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: null } }),
        },
        fund: {
          update: jest.fn().mockResolvedValue(updatedFund),
        },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb: any) => cb(mockTx));

      const result = await repo.updateWithCommittedCapitalCheck(sampleFund.id, updateData);

      expect(result).toEqual(updatedFund);
    });

    it('should throw validation error when committed capital exceeds new target', async () => {
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
        investment: {
          aggregate: jest.fn().mockResolvedValue({ _sum: { amount_usd: new Prisma.Decimal(300_000_000) } }),
        },
        fund: {
          update: jest.fn(),
        },
      };
      (prisma.$transaction as jest.Mock).mockImplementation(async (cb: any) => cb(mockTx));

      await expect(
        repo.updateWithCommittedCapitalCheck(sampleFund.id, updateData),
      ).rejects.toThrow(AppError);
      await expect(
        repo.updateWithCommittedCapitalCheck(sampleFund.id, updateData),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });

      expect(mockTx.fund.update).not.toHaveBeenCalled();
    });
  });
});
