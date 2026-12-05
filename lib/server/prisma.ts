import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

let sqlitePragmasApplied = false;

/**
 * Enable SQLite WAL mode and busy_timeout so concurrent transactions serialize
 * cleanly without SQLITE_BUSY errors. No-op on PostgreSQL.
 */
export async function ensureDbReady(): Promise<void> {
  if (sqlitePragmasApplied) return;
  sqlitePragmasApplied = true;
  const url = process.env.DATABASE_URL || '';
  if (url.startsWith('file:')) {
    try {
      await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
      await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 5000;');
      await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');
    } catch {
      // Ignore if already configured or non-SQLite
    }
  }
}

let sqliteWriteChain: Promise<unknown> = Promise.resolve();

/**
 * On embedded SQLite, serializes write transactions in-process to avoid
 * SQLITE_BUSY spin-waits under high concurrency. On PostgreSQL, runs concurrently.
 */
export function withDbWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL || '';
  if (!url.startsWith('file:')) {
    return fn();
  }
  const next = sqliteWriteChain.then(fn, fn);
  sqliteWriteChain = next.catch(() => {});
  return next;
}
