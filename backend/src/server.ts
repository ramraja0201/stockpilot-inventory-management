import http from 'http';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { createApp } from './app';
import { initSocketServer } from './sockets';

async function bootstrap() {
  const app = createApp();
  const httpServer = http.createServer(app);

  initSocketServer(httpServer);

  await prisma.$connect();
  logger.info('Connected to PostgreSQL database');

  httpServer.listen(env.PORT, () => {
    logger.info(`StockPilot API listening on port ${env.PORT}`, {
      env: env.NODE_ENV,
      allowedOrigins: env.allowedOrigins,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    httpServer.close(async () => {
      await prisma.$disconnect();
      logger.info('Shutdown complete');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error('Fatal server startup error', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
