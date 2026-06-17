import { FundService } from '../../../services/FundService';
import { AppError } from '../../../errors/AppError';
import type { IFundRepository } from '../../../repositories/interfaces/IFundRepository';
import type { Fund } from '@prisma/client';
import { Prisma } from '@prisma/client';

function createMockRepository(): jest.Mocked<IFundRepository> {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateWithCommittedCapitalCheck: jest.fn(),
  };
}

const sampleFund: Fund = {
  id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  name: 'Growth Fund I',
  status: 'Fundraising',
  vintage_year: 2024,
  target_size_usd: new Prisma.Decimal(500_000_000),
  created_at: new Date('2024-01-01'),
};

describe('FundService', () => {
  let repo: jest.Mocked<IFundRepository>;
  let service: FundService;

  beforeEach(() => {
    repo = createMockRepository();
    service = new FundService(repo);
  });

  describe('findAll', () => {
    it('should delegate to repository and return the result', async () => {
      const expected = { data: [sampleFund], total: 1 };
      repo.findAll.mockResolvedValue(expected);

      const result = await service.findAll(0, 20);

      expect(result).toEqual(expected);
      expect(repo.findAll).toHaveBeenCalledWith(0, 20);
    });
  });

  describe('findById', () => {
    it('should return the fund when found', async () => {
      repo.findById.mockResolvedValue(sampleFund);

      const result = await service.findById(sampleFund.id);

      expect(result).toEqual(sampleFund);
      expect(repo.findById).toHaveBeenCalledWith(sampleFund.id);
    });

    it('should throw AppError.notFound when fund does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.findById('nonexistent')).rejects.toThrow(AppError);
      await expect(service.findById('nonexistent')).rejects.toMatchObject({
        statusCode: 404,
        code: 'RESOURCE_NOT_FOUND',
        message: 'Fund with id nonexistent not found',
      });
    });
  });

  describe('create', () => {
    it('should delegate to repository and return the created fund', async () => {
      const input = {
        name: 'Growth Fund I',
        status: 'Fundraising' as const,
        vintage_year: 2024,
        target_size_usd: 500_000_000,
      };
      repo.create.mockResolvedValue(sampleFund);

      const result = await service.create(input);

      expect(result).toEqual(sampleFund);
      expect(repo.create).toHaveBeenCalledWith(input);
    });
  });

  describe('update', () => {
    it('should check existence then update and return the fund', async () => {
      const updateData = { name: 'Updated Fund' };
      const updatedFund = { ...sampleFund, name: 'Updated Fund' };
      repo.findById.mockResolvedValue(sampleFund);
      repo.update.mockResolvedValue(updatedFund);

      const result = await service.update(sampleFund.id, updateData);

      expect(result).toEqual(updatedFund);
      expect(repo.findById).toHaveBeenCalledWith(sampleFund.id);
      expect(repo.update).toHaveBeenCalledWith(sampleFund.id, updateData);
    });

    it('should throw AppError.notFound when fund does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.update('nonexistent', { name: 'X' })).rejects.toThrow(AppError);
      await expect(service.update('nonexistent', { name: 'X' })).rejects.toMatchObject({
        statusCode: 404,
        code: 'RESOURCE_NOT_FOUND',
      });
    });

    it('should not call repo.update when fund does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.update('nonexistent', { name: 'X' })).rejects.toThrow();

      expect(repo.update).not.toHaveBeenCalled();
    });

    it('should use updateWithCommittedCapitalCheck when target_size_usd is changed', async () => {
      const updatedFund = { ...sampleFund, target_size_usd: new Prisma.Decimal(200_000_000) };
      repo.findById.mockResolvedValue(sampleFund);
      repo.updateWithCommittedCapitalCheck.mockResolvedValue(updatedFund);

      const result = await service.update(sampleFund.id, { target_size_usd: 200_000_000 });

      expect(result).toEqual(updatedFund);
      expect(repo.updateWithCommittedCapitalCheck).toHaveBeenCalledWith(sampleFund.id, {
        target_size_usd: 200_000_000,
      });
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('should propagate validation error from updateWithCommittedCapitalCheck', async () => {
      repo.findById.mockResolvedValue(sampleFund);
      repo.updateWithCommittedCapitalCheck.mockRejectedValue(
        AppError.validation('Cannot reduce target size below committed capital. Committed: 300000000'),
      );

      await expect(
        service.update(sampleFund.id, { target_size_usd: 200_000_000 }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });

      expect(repo.update).not.toHaveBeenCalled();
    });

    it('should use regular update when target_size_usd is not being changed', async () => {
      const updatedFund = { ...sampleFund, name: 'Renamed Fund' };
      repo.findById.mockResolvedValue(sampleFund);
      repo.update.mockResolvedValue(updatedFund);

      await service.update(sampleFund.id, { name: 'Renamed Fund' });

      expect(repo.update).toHaveBeenCalledWith(sampleFund.id, { name: 'Renamed Fund' });
      expect(repo.updateWithCommittedCapitalCheck).not.toHaveBeenCalled();
    });
  });
});
