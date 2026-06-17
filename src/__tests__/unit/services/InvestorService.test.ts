import { InvestorService } from '../../../services/InvestorService';
import { AppError } from '../../../errors/AppError';
import { Prisma } from '@prisma/client';
import type { IInvestorRepository } from '../../../repositories/interfaces/IInvestorRepository';
import type { Investor } from '@prisma/client';

function createMockRepository(): jest.Mocked<IInvestorRepository> {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
  };
}

const sampleInvestor: Investor = {
  id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
  name: 'John Doe',
  email: 'john@example.com',
  investor_type: 'Individual',
  created_at: new Date('2024-01-01'),
};

describe('InvestorService', () => {
  let repo: jest.Mocked<IInvestorRepository>;
  let service: InvestorService;

  beforeEach(() => {
    repo = createMockRepository();
    service = new InvestorService(repo);
  });

  describe('findAll', () => {
    it('should delegate to repository and return the result', async () => {
      const expected = { data: [sampleInvestor], total: 1 };
      repo.findAll.mockResolvedValue(expected);

      const result = await service.findAll(0, 20);

      expect(result).toEqual(expected);
      expect(repo.findAll).toHaveBeenCalledWith(0, 20);
    });
  });

  describe('create', () => {
    it('should delegate to repository and return the created investor', async () => {
      const input = {
        name: 'John Doe',
        email: 'john@example.com',
        investor_type: 'Individual' as const,
      };
      repo.create.mockResolvedValue(sampleInvestor);

      const result = await service.create(input);

      expect(result).toEqual(sampleInvestor);
      expect(repo.create).toHaveBeenCalledWith(input);
    });

    it('should throw AppError.conflict when email already exists (P2002)', async () => {
      const input = {
        name: 'John Doe',
        email: 'john@example.com',
        investor_type: 'Individual' as const,
      };
      const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.0.0',
      });
      repo.create.mockRejectedValue(prismaError);

      await expect(service.create(input)).rejects.toThrow(AppError);
      await expect(service.create(input)).rejects.toMatchObject({
        statusCode: 409,
        code: 'CONFLICT',
        message: 'An investor with this email already exists',
      });
    });

    it('should rethrow non-P2002 Prisma errors', async () => {
      const input = {
        name: 'John Doe',
        email: 'john@example.com',
        investor_type: 'Individual' as const,
      };
      const prismaError = new Prisma.PrismaClientKnownRequestError('Foreign key constraint', {
        code: 'P2003',
        clientVersion: '5.0.0',
      });
      repo.create.mockRejectedValue(prismaError);

      await expect(service.create(input)).rejects.toThrow(
        Prisma.PrismaClientKnownRequestError,
      );
      await expect(service.create(input)).rejects.toMatchObject({ code: 'P2003' });
    });

    it('should rethrow generic errors', async () => {
      const input = {
        name: 'John Doe',
        email: 'john@example.com',
        investor_type: 'Individual' as const,
      };
      const genericError = new Error('Database connection failed');
      repo.create.mockRejectedValue(genericError);

      await expect(service.create(input)).rejects.toThrow('Database connection failed');
    });
  });
});
