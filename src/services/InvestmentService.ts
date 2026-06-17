import type { Investment } from '@prisma/client';
import type { IInvestmentRepository } from '../repositories/interfaces/IInvestmentRepository';
import type { IFundRepository } from '../repositories/interfaces/IFundRepository';
import type { IInvestorRepository } from '../repositories/interfaces/IInvestorRepository';
import { AppError } from '../errors/AppError';

export interface CreateInvestmentData {
  investor_id: string;
  amount_usd: number;
  investment_date: string;
}

export class InvestmentService {
  constructor(
    private readonly repository: IInvestmentRepository,
    private readonly fundRepository: IFundRepository,
    private readonly investorRepository: IInvestorRepository,
  ) {}

  async findByFund(
    fundId: string,
    skip: number,
    take: number,
  ): Promise<{ data: Investment[]; total: number }> {
    const fund = await this.fundRepository.findById(fundId);
    if (fund === null) {
      throw AppError.notFound(`Fund with id ${fundId} not found`);
    }
    return this.repository.findByFund(fundId, skip, take);
  }

  async create(fundId: string, data: CreateInvestmentData): Promise<Investment> {
    const fund = await this.fundRepository.findById(fundId);
    if (fund === null) {
      throw AppError.notFound(`Fund with id ${fundId} not found`);
    }

    const investor = await this.investorRepository.findById(data.investor_id);
    if (investor === null) {
      throw AppError.notFound(`Investor with id ${data.investor_id} not found`);
    }

    const fundTargetSize = Number(fund.target_size_usd);
    if (data.amount_usd > fundTargetSize) {
      throw AppError.validation('Investment amount exceeds fund target size');
    }

    return this.repository.createWithCapacityCheck(
      {
        fund_id: fundId,
        investor_id: data.investor_id,
        amount_usd: data.amount_usd,
        investment_date: new Date(data.investment_date),
      },
      fundTargetSize,
    );
  }
}
