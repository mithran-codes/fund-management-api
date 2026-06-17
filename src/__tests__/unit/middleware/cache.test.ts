import type { Request, Response, NextFunction } from 'express';

const mockLogger = {
  warn: jest.fn(),
  info: jest.fn(),
  error: jest.fn(),
};

jest.mock('../../../lib/logger', () => ({
  default: mockLogger,
  __esModule: true,
}));

const redisModule = {
  redisClient: null as any,
  disconnectRedis: jest.fn(),
};

jest.mock('../../../lib/redis', () => redisModule);

import { cacheResponse, invalidateCache } from '../../../middleware/cache';

function createMockRedis() {
  return {
    get: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
    scan: jest.fn(),
  };
}

function createMocks(overrides: Partial<Request> = {}) {
  const req = {
    originalUrl: '/api/funds',
    method: 'GET',
    ...overrides,
  } as unknown as Request;

  const jsonFn = jest.fn().mockReturnThis();
  const res = {
    set: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
    json: jsonFn,
    statusCode: 200,
  } as unknown as Response;

  const next: NextFunction = jest.fn();
  return { req, res, next };
}

const keyFn = (req: Request) => `cache:${req.originalUrl}`;

describe('cacheResponse middleware', () => {
  beforeEach(() => {
    redisModule.redisClient = null;
    jest.clearAllMocks();
  });

  it('should call next immediately when redisClient is null', async () => {
    redisModule.redisClient = null;
    const { req, res, next } = createMocks();
    const middleware = cacheResponse(keyFn, 60);

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.send).not.toHaveBeenCalled();
  });

  it('should return cached response with X-Cache HIT when cache has data', async () => {
    const mockRedis = createMockRedis();
    mockRedis.get.mockResolvedValue('{"data":"cached"}');
    redisModule.redisClient = mockRedis;

    const { req, res, next } = createMocks();
    const middleware = cacheResponse(keyFn, 60);

    await middleware(req, res, next);

    expect(mockRedis.get).toHaveBeenCalledWith('cache:/api/funds');
    expect(res.set).toHaveBeenCalledWith('X-Cache', 'HIT');
    expect(res.set).toHaveBeenCalledWith('Content-Type', 'application/json');
    expect(res.send).toHaveBeenCalledWith('{"data":"cached"}');
    expect(next).not.toHaveBeenCalled();
  });

  it('should patch res.json and call next on cache MISS', async () => {
    const mockRedis = createMockRedis();
    mockRedis.get.mockResolvedValue(null);
    mockRedis.setex.mockResolvedValue('OK');
    redisModule.redisClient = mockRedis;

    const { req, res, next } = createMocks();
    const originalJson = res.json;
    const middleware = cacheResponse(keyFn, 60);

    await middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    // res.json should have been replaced
    expect(res.json).not.toBe(originalJson);
  });

  it('should call setex when patched res.json is called with 2xx status', async () => {
    const mockRedis = createMockRedis();
    mockRedis.get.mockResolvedValue(null);
    mockRedis.setex.mockResolvedValue('OK');
    redisModule.redisClient = mockRedis;

    const { req, res, next } = createMocks();
    const middleware = cacheResponse(keyFn, 120);

    await middleware(req, res, next);

    // Simulate controller calling res.json
    (res as any).statusCode = 200;
    res.json({ items: [1, 2, 3] });

    expect(res.set).toHaveBeenCalledWith('X-Cache', 'MISS');
    expect(mockRedis.setex).toHaveBeenCalledWith(
      'cache:/api/funds',
      120,
      JSON.stringify({ items: [1, 2, 3] }),
    );
  });

  it('should skip setex when patched res.json is called with non-2xx status', async () => {
    const mockRedis = createMockRedis();
    mockRedis.get.mockResolvedValue(null);
    redisModule.redisClient = mockRedis;

    const { req, res, next } = createMocks();
    const middleware = cacheResponse(keyFn, 60);

    await middleware(req, res, next);

    // Simulate a 404 response
    (res as any).statusCode = 404;
    res.json({ error: 'Not found' });

    expect(res.set).toHaveBeenCalledWith('X-Cache', 'MISS');
    expect(mockRedis.setex).not.toHaveBeenCalled();
  });

  it('should log warning and not crash when setex fails', async () => {
    const mockRedis = createMockRedis();
    mockRedis.get.mockResolvedValue(null);
    mockRedis.setex.mockRejectedValue(new Error('Redis write error'));
    redisModule.redisClient = mockRedis;

    const { req, res, next } = createMocks();
    const middleware = cacheResponse(keyFn, 60);

    await middleware(req, res, next);

    (res as any).statusCode = 200;
    res.json({ ok: true });

    // Allow the rejected promise to be caught
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'cache:/api/funds' }),
      'Redis SETEX failed',
    );
  });

  it('should log warning and call next when redis GET fails', async () => {
    const mockRedis = createMockRedis();
    mockRedis.get.mockRejectedValue(new Error('Redis read error'));
    redisModule.redisClient = mockRedis;

    const { req, res, next } = createMocks();
    const middleware = cacheResponse(keyFn, 60);

    await middleware(req, res, next);

    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'cache:/api/funds' }),
      'Redis GET failed — falling through to DB',
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});

describe('invalidateCache', () => {
  beforeEach(() => {
    redisModule.redisClient = null;
    jest.clearAllMocks();
  });

  it('should return immediately when redisClient is null', async () => {
    redisModule.redisClient = null;

    await invalidateCache('some:key');
    // No error thrown, nothing happened
  });

  it('should call del directly for a pattern without wildcard', async () => {
    const mockRedis = createMockRedis();
    mockRedis.del.mockResolvedValue(1);
    redisModule.redisClient = mockRedis;

    await invalidateCache('cache:/api/funds/1');

    expect(mockRedis.del).toHaveBeenCalledWith('cache:/api/funds/1');
    expect(mockRedis.scan).not.toHaveBeenCalled();
  });

  it('should use scan loop for pattern with wildcard', async () => {
    const mockRedis = createMockRedis();
    mockRedis.scan
      .mockResolvedValueOnce(['5', ['cache:/api/funds/1', 'cache:/api/funds/2']])
      .mockResolvedValueOnce(['0', ['cache:/api/funds/3']]);
    mockRedis.del.mockResolvedValue(1);
    redisModule.redisClient = mockRedis;

    await invalidateCache('cache:/api/funds/*');

    expect(mockRedis.scan).toHaveBeenCalledWith('0', 'MATCH', 'cache:/api/funds/*', 'COUNT', 100);
    expect(mockRedis.scan).toHaveBeenCalledWith('5', 'MATCH', 'cache:/api/funds/*', 'COUNT', 100);
    expect(mockRedis.del).toHaveBeenCalledTimes(2);
    expect(mockRedis.del).toHaveBeenCalledWith('cache:/api/funds/1', 'cache:/api/funds/2');
    expect(mockRedis.del).toHaveBeenCalledWith('cache:/api/funds/3');
  });

  it('should not call del when scan returns empty keys', async () => {
    const mockRedis = createMockRedis();
    mockRedis.scan.mockResolvedValueOnce(['0', []]);
    redisModule.redisClient = mockRedis;

    await invalidateCache('cache:/api/empty/*');

    expect(mockRedis.scan).toHaveBeenCalledTimes(1);
    expect(mockRedis.del).not.toHaveBeenCalled();
  });

  it('should handle multiple patterns', async () => {
    const mockRedis = createMockRedis();
    mockRedis.del.mockResolvedValue(1);
    mockRedis.scan.mockResolvedValueOnce(['0', ['key1']]);
    redisModule.redisClient = mockRedis;

    await invalidateCache('cache:exact', 'cache:wild:*');

    expect(mockRedis.del).toHaveBeenCalledWith('cache:exact');
    expect(mockRedis.scan).toHaveBeenCalledTimes(1);
    expect(mockRedis.del).toHaveBeenCalledWith('key1');
  });

  it('should log warning when invalidation fails', async () => {
    const mockRedis = createMockRedis();
    mockRedis.del.mockRejectedValue(new Error('Redis del error'));
    redisModule.redisClient = mockRedis;

    await invalidateCache('cache:broken');

    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ pattern: 'cache:broken' }),
      'Redis cache invalidation failed',
    );
  });

  it('should log warning when scan fails during wildcard invalidation', async () => {
    const mockRedis = createMockRedis();
    mockRedis.scan.mockRejectedValue(new Error('Redis scan error'));
    redisModule.redisClient = mockRedis;

    await invalidateCache('cache:broken:*');

    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ pattern: 'cache:broken:*' }),
      'Redis cache invalidation failed',
    );
  });
});
