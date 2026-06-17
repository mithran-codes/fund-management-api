import type { Investment } from '@prisma/client';

export interface CreateInvestmentInput {
  fund_id: string;
  investor_id: string;
  amount_usd: number;
  investment_date: Date;
}

export interface IInvestmentRepository {
  findByFund(
    fundId: string,
    skip: number,
    take: number,
  ): Promise<{ data: Investment[]; total: number }>;
  sumCommittedCapital(fundId: string): Promise<number>;
  create(data: CreateInvestmentInput): Promise<Investment>;
  createWithCapacityCheck(data: CreateInvestmentInput, targetSizeUsd: number): Promise<Investment>;
}
