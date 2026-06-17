import type { Fund, Prisma } from '@prisma/client';

export interface IFundRepository {
  findAll(skip: number, take: number): Promise<{ data: Fund[]; total: number }>;
  findById(id: string): Promise<Fund | null>;
  create(data: Prisma.FundCreateInput): Promise<Fund>;
  update(id: string, data: Prisma.FundUpdateInput): Promise<Fund>;
  updateWithCommittedCapitalCheck(id: string, data: Prisma.FundUpdateInput): Promise<Fund>;
}
