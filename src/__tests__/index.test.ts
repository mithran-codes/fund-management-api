jest.mock('../app', () => {
  const mockServer = {
    close: jest.fn((cb: () => void) => cb()),
  };
  const mockApp = {
    listen: jest.fn((_port: number, cb: () => void) => {
      cb();
      return mockServer;
    }),
  };
  return { __esModule: true, default: mockApp, __mockServer: mockServer };
});

jest.mock('../lib/prisma', () => ({
  __esModule: true,
  default: { $disconnect: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('../lib/redis', () => ({
  disconnectRedis: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

describe('index.ts - Server bootstrap', () => {
  const originalEnv = process.env.PORT;
  let mockExit: jest.SpyInstance;
  let processOnSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.resetModules();
    mockExit = jest.spyOn(process, 'exit').mockImplementation(() => undefined as never);
    processOnSpy = jest.spyOn(process, 'on');
  });

  afterEach(() => {
    mockExit.mockRestore();
    processOnSpy.mockRestore();
    if (originalEnv !== undefined) {
      process.env.PORT = originalEnv;
    } else {
      delete process.env.PORT;
    }
    jest.clearAllMocks();
  });

  it('should start server on default port 3000', () => {
    delete process.env.PORT;

    require('../index');

    const app = require('../app').default;
    expect(app.listen).toHaveBeenCalledWith(3000, expect.any(Function));
  });

  it('should use custom PORT from env', () => {
    process.env.PORT = '4000';

    require('../index');

    const app = require('../app').default;
    expect(app.listen).toHaveBeenCalledWith(4000, expect.any(Function));
  });

  it('should exit with 0 on SIGTERM when cleanup succeeds', async () => {
    require('../index');

    const sigTermCall = processOnSpy.mock.calls.find(
      (call: [string, (...args: unknown[]) => void]) => call[0] === 'SIGTERM',
    );
    expect(sigTermCall).toBeDefined();

    const sigTermHandler = sigTermCall![1] as () => void;
    sigTermHandler();

    // Allow promise chain to resolve
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockExit).toHaveBeenCalledWith(0);
  });

  it('should exit with 1 on SIGTERM when cleanup fails', async () => {
    const prisma = require('../lib/prisma').default;
    prisma.$disconnect.mockRejectedValueOnce(new Error('Disconnect failed'));

    require('../index');

    const sigTermCall = processOnSpy.mock.calls.find(
      (call: [string, (...args: unknown[]) => void]) => call[0] === 'SIGTERM',
    );
    expect(sigTermCall).toBeDefined();

    const sigTermHandler = sigTermCall![1] as () => void;
    sigTermHandler();

    // Allow promise chain to resolve
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockExit).toHaveBeenCalledWith(1);
  });
});
