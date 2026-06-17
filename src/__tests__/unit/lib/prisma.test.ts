const mockPrismaInstance = {
  $connect: jest.fn(),
  $disconnect: jest.fn(),
};

const MockPrismaClient = jest.fn().mockReturnValue(mockPrismaInstance);

jest.mock('@prisma/client', () => ({
  PrismaClient: MockPrismaClient,
}));

describe('prisma', () => {
  it('should export a PrismaClient instance with expected methods', () => {
    // Clear to track fresh calls from require
    MockPrismaClient.mockClear();

    const prisma = require('../../../lib/prisma').default;

    expect(prisma).toBeDefined();
    expect(prisma).toHaveProperty('$connect');
    expect(prisma).toHaveProperty('$disconnect');
    expect(prisma).toBe(mockPrismaInstance);
  });

  it('should create exactly one PrismaClient on module load', () => {
    // resetModules so the next require re-executes the module
    jest.resetModules();
    MockPrismaClient.mockClear();

    require('../../../lib/prisma');

    expect(MockPrismaClient).toHaveBeenCalledTimes(1);
  });
});
