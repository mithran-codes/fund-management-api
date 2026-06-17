import type { Fund, Prisma, PrismaClient } from '@prisma/client';
import type { IFundRepository } from './interfaces/IFundRepository';
import { AppError } from '../errors/AppError';

export class FundRepository implements IFundRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(skip: number, take: number): Promise<{ data: Fund[]; total: number }> {
    const [data, total] = await Promise.all([
      this.prisma.fund.findMany({
        orderBy: { created_at: 'desc' },
        skip,
        take,
      }),
      this.prisma.fund.count(),
    ]);

    return { data, total };
  }

  async findById(id: string): Promise<Fund | null> {
    return this.prisma.fund.findUnique({ where: { id } });
  }

  async create(data: Prisma.FundCreateInput): Promise<Fund> {
    return this.prisma.fund.create({ data });
  }

  async update(id: string, data: Prisma.FundUpdateInput): Promise<Fund> {
    return this.prisma.fund.update({ where: { id }, data });
  }

  async updateWithCommittedCapitalCheck(
    id: string,
    data: Prisma.FundUpdateInput,
  ): Promise<Fund> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM funds WHERE id = ${id}::uuid FOR UPDATE`;

      const result = await tx.investment.aggregate({
        where: { fund_id: id },
        _sum: { amount_usd: true },
      });
      const totalCommitted = Number(result._sum.amount_usd ?? 0);

      const newTargetSize = Number(data.target_size_usd);
      if (totalCommitted > newTargetSize) {
        throw AppError.validation(
          `Cannot reduce target size below committed capital. Committed: ${totalCommitted}`,
        );
      }

      return tx.fund.update({ where: { id }, data });
    });
  }
}
