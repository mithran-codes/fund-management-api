import type { Investment, PrismaClient } from '@prisma/client';
import type {
  CreateInvestmentInput,
  IInvestmentRepository,
} from './interfaces/IInvestmentRepository';
import { AppError } from '../errors/AppError';

export class InvestmentRepository implements IInvestmentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByFund(
    fundId: string,
    skip: number,
    take: number,
  ): Promise<{ data: Investment[]; total: number }> {
    const [data, total] = await Promise.all([
      this.prisma.investment.findMany({
        where: { fund_id: fundId },
        orderBy: { investment_date: 'desc' },
        skip,
        take,
      }),
      this.prisma.investment.count({ where: { fund_id: fundId } }),
    ]);

    return { data, total };
  }

  async sumCommittedCapital(fundId: string): Promise<number> {
    const result = await this.prisma.investment.aggregate({
      where: { fund_id: fundId },
      _sum: { amount_usd: true },
    });
    return Number(result._sum.amount_usd ?? 0);
  }

  async createWithCapacityCheck(
    data: CreateInvestmentInput,
    targetSizeUsd: number,
  ): Promise<Investment> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM funds WHERE id = ${data.fund_id}::uuid FOR UPDATE`;

      const result = await tx.investment.aggregate({
        where: { fund_id: data.fund_id },
        _sum: { amount_usd: true },
      });
      const totalCommitted = Number(result._sum.amount_usd ?? 0);

      if (totalCommitted + data.amount_usd > targetSizeUsd) {
        throw AppError.validation(
          `Investment would exceed fund's remaining capacity. Available: ${targetSizeUsd - totalCommitted}`,
        );
      }

      return tx.investment.create({ data });
    });
  }

  async create(data: CreateInvestmentInput): Promise<Investment> {
    return this.prisma.investment.create({ data });
  }
}
