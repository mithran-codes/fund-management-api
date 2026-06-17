import type { Request, Response, NextFunction } from 'express';
import { redisClient } from '../lib/redis';
import logger from '../lib/logger';

type KeyFn = (req: Request) => string;

function cacheResponse(keyFn: KeyFn, ttlSeconds: number) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!redisClient) return next();

    const key = keyFn(req);

    try {
      const cached = await redisClient.get(key);
      if (cached) {
        res.set('X-Cache', 'HIT');
        res.set('Content-Type', 'application/json');
        res.send(cached);
        return;
      }
    } catch (err) {
      logger.warn({ err, key }, 'Redis GET failed — falling through to DB');
      return next();
    }

    const originalJson = res.json.bind(res);
    res.json = function (body: unknown) {
      res.set('X-Cache', 'MISS');
      const serialized = JSON.stringify(body);

      if (redisClient && res.statusCode >= 200 && res.statusCode < 300) {
        redisClient.setex(key, ttlSeconds, serialized).catch((err) => {
          logger.warn({ err, key }, 'Redis SETEX failed');
        });
      }

      res.set('Content-Type', 'application/json');
      return originalJson(body);
    } as Response['json'];

    next();
  };
}

async function invalidateCache(...patterns: string[]): Promise<void> {
  if (!redisClient) return;

  for (const pattern of patterns) {
    try {
      if (!pattern.includes('*')) {
        await redisClient.del(pattern);
        continue;
      }

      let cursor = '0';
      do {
        const [nextCursor, keys] = await redisClient.scan(
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          100,
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          await redisClient.del(...keys);
        }
      } while (cursor !== '0');
    } catch (err) {
      logger.warn({ err, pattern }, 'Redis cache invalidation failed');
    }
  }
}

export { cacheResponse, invalidateCache };
