import type { Fund, Prisma } from '@prisma/client';
import type { IFundRepository } from '../repositories/interfaces/IFundRepository';
import { AppError } from '../errors/AppError';

export class FundService {
  constructor(private readonly repository: IFundRepository) {}

  async findAll(skip: number, take: number): Promise<{ data: Fund[]; total: number }> {
    return this.repository.findAll(skip, take);
  }

  async findById(id: string): Promise<Fund> {
    const fund = await this.repository.findById(id);
    if (fund === null) {
      throw AppError.notFound(`Fund with id ${id} not found`);
    }
    return fund;
  }

  async create(data: Prisma.FundCreateInput): Promise<Fund> {
    return this.repository.create(data);
  }

  async update(id: string, data: Prisma.FundUpdateInput): Promise<Fund> {
    const existing = await this.repository.findById(id);
    if (existing === null) {
      throw AppError.notFound(`Fund with id ${id} not found`);
    }

    if (data.target_size_usd !== undefined) {
      return this.repository.updateWithCommittedCapitalCheck(id, data);
    }

    return this.repository.update(id, data);
  }
}
