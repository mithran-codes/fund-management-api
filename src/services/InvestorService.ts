import type { Investor, Prisma } from '@prisma/client';
import { Prisma as PrismaNamespace } from '@prisma/client';
import type { IInvestorRepository } from '../repositories/interfaces/IInvestorRepository';
import { AppError } from '../errors/AppError';

export class InvestorService {
  constructor(private readonly repository: IInvestorRepository) {}

  async findAll(skip: number, take: number): Promise<{ data: Investor[]; total: number }> {
    return this.repository.findAll(skip, take);
  }

  async create(data: Prisma.InvestorCreateInput): Promise<Investor> {
    try {
      return await this.repository.create(data);
    } catch (err) {
      if (err instanceof PrismaNamespace.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw AppError.conflict('An investor with this email already exists');
      }
      throw err;
    }
  }
}
