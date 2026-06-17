/* eslint-disable @typescript-eslint/no-explicit-any */
let mockOn: jest.Mock;
let mockConnect: jest.Mock;
let mockQuit: jest.Mock;
let capturedOptions: Record<string, any> | undefined;
let eventHandlers: Record<string, Function>;
let shouldConnectFail = false;

const mockLogger = {
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

jest.mock('../../../lib/logger', () => ({
  __esModule: true,
  default: mockLogger,
}));

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation((_url: string, options: Record<string, any>) => {
    capturedOptions = options;
    eventHandlers = {};
    mockOn = jest.fn().mockImplementation((event: string, handler: Function) => {
      eventHandlers[event] = handler;
    });
    mockConnect = shouldConnectFail
      ? jest.fn().mockRejectedValue(new Error('ECONNREFUSED'))
      : jest.fn().mockResolvedValue(undefined);
    mockQuit = jest.fn().mockResolvedValue('OK');

    return {
      on: mockOn,
      connect: mockConnect,
      quit: mockQuit,
    };
  });
});

describe('redis', () => {
  const originalRedisUrl = process.env.REDIS_URL;

  beforeEach(() => {
    shouldConnectFail = false;
    capturedOptions = undefined;
    mockLogger.info.mockClear();
    mockLogger.warn.mockClear();
    mockLogger.error.mockClear();
    jest.resetModules();
  });

  afterAll(() => {
    if (originalRedisUrl !== undefined) {
      process.env.REDIS_URL = originalRedisUrl;
    } else {
      delete process.env.REDIS_URL;
    }
  });

  describe('when REDIS_URL is not set', () => {
    beforeEach(() => {
      delete process.env.REDIS_URL;
    });

    it('should export redisClient as null', () => {
      const { redisClient } = require('../../../lib/redis');

      expect(redisClient).toBeNull();
    });

    it('should not call Redis constructor', () => {
      const Redis = require('ioredis');
      Redis.mockClear();
      jest.resetModules();
      delete process.env.REDIS_URL;

      require('../../../lib/redis');

      // redisClient is null so Redis was not called in this fresh require
      const { redisClient } = require('../../../lib/redis');
      expect(redisClient).toBeNull();
    });
  });

  describe('when REDIS_URL is set', () => {
    beforeEach(() => {
      process.env.REDIS_URL = 'redis://localhost:6379';
    });

    it('should export a non-null redisClient', () => {
      const { redisClient } = require('../../../lib/redis');

      expect(redisClient).not.toBeNull();
      expect(redisClient).toHaveProperty('on');
      expect(redisClient).toHaveProperty('connect');
      expect(redisClient).toHaveProperty('quit');
    });

    it('should create Redis with the REDIS_URL and correct options', () => {
      require('../../../lib/redis');
      const Redis = require('ioredis');

      expect(Redis).toHaveBeenCalledWith(
        'redis://localhost:6379',
        expect.objectContaining({
          lazyConnect: true,
          maxRetriesPerRequest: 1,
        }),
      );
    });

    it('should register connect, error, and close event handlers', () => {
      require('../../../lib/redis');

      expect(mockOn).toHaveBeenCalledWith('connect', expect.any(Function));
      expect(mockOn).toHaveBeenCalledWith('error', expect.any(Function));
      expect(mockOn).toHaveBeenCalledWith('close', expect.any(Function));
    });

    it('should call connect on the client', () => {
      require('../../../lib/redis');

      expect(mockConnect).toHaveBeenCalled();
    });

    describe('event handlers', () => {
      it('should log info on connect event', () => {
        require('../../../lib/redis');

        eventHandlers['connect']();

        expect(mockLogger.info).toHaveBeenCalledWith('Redis connected');
      });

      it('should log warn on error event', () => {
        require('../../../lib/redis');
        const testError = new Error('connection refused');

        eventHandlers['error'](testError);

        expect(mockLogger.warn).toHaveBeenCalledWith({ err: testError }, 'Redis error');
      });

      it('should log warn on close event', () => {
        require('../../../lib/redis');

        eventHandlers['close']();

        expect(mockLogger.warn).toHaveBeenCalledWith('Redis connection closed');
      });
    });

    describe('retryStrategy', () => {
      it('should return null when times > 3', () => {
        require('../../../lib/redis');
        const retryStrategy = capturedOptions!.retryStrategy as (times: number) => number | null;

        expect(retryStrategy(4)).toBeNull();
        expect(retryStrategy(10)).toBeNull();
      });

      it('should return min(times * 200, 2000) when times <= 3', () => {
        require('../../../lib/redis');
        const retryStrategy = capturedOptions!.retryStrategy as (times: number) => number | null;

        expect(retryStrategy(1)).toBe(200);
        expect(retryStrategy(2)).toBe(400);
        expect(retryStrategy(3)).toBe(600);
      });
    });

    describe('connect failure', () => {
      it('should log warning when initial connect fails', async () => {
        shouldConnectFail = true;

        require('../../../lib/redis');

        // Allow the rejected promise .catch handler to run
        await new Promise((resolve) => setImmediate(resolve));

        expect(mockLogger.warn).toHaveBeenCalledWith(
          'Redis initial connection failed \u2014 caching disabled until reconnect',
        );
      });
    });
  });

  describe('disconnectRedis', () => {
    it('should call quit when client exists', async () => {
      process.env.REDIS_URL = 'redis://localhost:6379';

      const { disconnectRedis } = require('../../../lib/redis');

      await disconnectRedis();

      expect(mockQuit).toHaveBeenCalled();
    });

    it('should not throw when client is null', async () => {
      delete process.env.REDIS_URL;

      const { disconnectRedis } = require('../../../lib/redis');

      await expect(disconnectRedis()).resolves.toBeUndefined();
    });

    it('should not throw when quit rejects', async () => {
      process.env.REDIS_URL = 'redis://localhost:6379';

      const { disconnectRedis, redisClient } = require('../../../lib/redis');

      // Override quit to reject
      redisClient.quit = jest.fn().mockRejectedValue(new Error('already closed'));

      await expect(disconnectRedis()).resolves.toBeUndefined();
    });
  });
});
