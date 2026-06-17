import type { Investor, Prisma } from '@prisma/client';

export interface IInvestorRepository {
  findAll(skip: number, take: number): Promise<{ data: Investor[]; total: number }>;
  findById(id: string): Promise<Investor | null>;
  create(data: Prisma.InvestorCreateInput): Promise<Investor>;
}
