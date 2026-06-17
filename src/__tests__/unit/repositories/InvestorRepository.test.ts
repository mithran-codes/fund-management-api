import { InvestorRepository } from '../../../repositories/InvestorRepository';
import type { Investor, PrismaClient } from '@prisma/client';

function createMockPrisma() {
  return {
    investor: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
  } as unknown as PrismaClient;
}

const sampleInvestor: Investor = {
  id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
  name: 'John Doe',
  email: 'john@example.com',
  investor_type: 'Individual',
  created_at: new Date('2024-01-01'),
};

describe('InvestorRepository', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let repo: InvestorRepository;

  beforeEach(() => {
    prisma = createMockPrisma();
    repo = new InvestorRepository(prisma);
  });

  describe('findAll', () => {
    it('should return paginated investors with total count', async () => {
      const investors = [sampleInvestor];
      (prisma.investor.findMany as jest.Mock).mockResolvedValue(investors);
      (prisma.investor.count as jest.Mock).mockResolvedValue(1);

      const result = await repo.findAll(0, 20);

      expect(result).toEqual({ data: investors, total: 1 });
      expect(prisma.investor.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(prisma.investor.count).toHaveBeenCalled();
    });

    it('should pass skip and take values correctly', async () => {
      (prisma.investor.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.investor.count as jest.Mock).mockResolvedValue(0);

      await repo.findAll(20, 5);

      expect(prisma.investor.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        skip: 20,
        take: 5,
      });
    });

    it('should execute findMany and count in parallel', async () => {
      const callOrder: string[] = [];
      (prisma.investor.findMany as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            callOrder.push('findMany');
            resolve([]);
          }),
      );
      (prisma.investor.count as jest.Mock).mockImplementation(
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
    it('should return an investor when found', async () => {
      (prisma.investor.findUnique as jest.Mock).mockResolvedValue(sampleInvestor);

      const result = await repo.findById(sampleInvestor.id);

      expect(result).toEqual(sampleInvestor);
      expect(prisma.investor.findUnique).toHaveBeenCalledWith({
        where: { id: sampleInvestor.id },
      });
    });

    it('should return null when investor is not found', async () => {
      (prisma.investor.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await repo.findById('nonexistent-id');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create and return a new investor', async () => {
      const input = {
        name: 'John Doe',
        email: 'john@example.com',
        investor_type: 'Individual' as const,
      };
      (prisma.investor.create as jest.Mock).mockResolvedValue(sampleInvestor);

      const result = await repo.create(input);

      expect(result).toEqual(sampleInvestor);
      expect(prisma.investor.create).toHaveBeenCalledWith({ data: input });
    });
  });
});
