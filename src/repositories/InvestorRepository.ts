import type { Investor, Prisma, PrismaClient } from '@prisma/client';
import type { IInvestorRepository } from './interfaces/IInvestorRepository';

export class InvestorRepository implements IInvestorRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(skip: number, take: number): Promise<{ data: Investor[]; total: number }> {
    const [data, total] = await Promise.all([
      this.prisma.investor.findMany({
        orderBy: { created_at: 'desc' },
        skip,
        take,
      }),
      this.prisma.investor.count(),
    ]);

    return { data, total };
  }

  async findById(id: string): Promise<Investor | null> {
    return this.prisma.investor.findUnique({ where: { id } });
  }

  async create(data: Prisma.InvestorCreateInput): Promise<Investor> {
    return this.prisma.investor.create({ data });
  }
}
