import { PrismaClient } from '@prisma/client';

// Serialize BigInt safely for JSON responses.
(BigInt.prototype as unknown as { toJSON: () => unknown }).toJSON = function () {
  const n = Number(this as unknown as bigint);
  return Number.isSafeInteger(n) ? n : (this as unknown as bigint).toString();
};

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
