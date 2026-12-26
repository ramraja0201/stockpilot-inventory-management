import { PrismaClient } from '@prisma/client';
import { env } from './env';

declare global {
  // eslint-disable-next-line no-var
  var __stockpilotPrisma: PrismaClient | undefined;
}

export const prisma =
  global.__stockpilotPrisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  global.__stockpilotPrisma = prisma;
}
