import app from './app';
import prisma from './lib/prisma';
import { disconnectRedis } from './lib/redis';
import logger from './lib/logger';

const PORT = parseInt(process.env.PORT ?? '3000', 10);

const server = app.listen(PORT, () => {
  logger.info({ port: PORT }, 'Server started');
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    Promise.all([prisma.$disconnect(), disconnectRedis()])
      .then(() => {
        process.exit(0);
      })
      .catch(() => {
        process.exit(1);
      });
  });
});
