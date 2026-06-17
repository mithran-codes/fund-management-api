import Redis from 'ioredis';
import logger from './logger';

let redisClient: Redis | null = null;

if (process.env.REDIS_URL) {
  redisClient = new Redis(process.env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy(times) {
      if (times > 3) return null;
      return Math.min(times * 200, 2000);
    },
  });

  redisClient.on('connect', () => logger.info('Redis connected'));
  redisClient.on('error', (err) => logger.warn({ err }, 'Redis error'));
  redisClient.on('close', () => logger.warn('Redis connection closed'));

  redisClient.connect().catch(() => {
    logger.warn('Redis initial connection failed — caching disabled until reconnect');
  });
}

async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit().catch(() => undefined);
  }
}

export { redisClient, disconnectRedis };
