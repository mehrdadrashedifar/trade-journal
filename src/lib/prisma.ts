import "server-only";

import { createPrismaClient } from "@/lib/prisma-client";

const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createPrismaClient>;
};

/**
 * Prisma Client singleton.
 *
 * Next.js hot-reloads server modules in development, which would otherwise
 * open a new SQLite connection on every reload until the file handle limit is
 * reached. Caching the instance on `globalThis` keeps a single connection.
 */
export const prisma: ReturnType<typeof createPrismaClient> =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
