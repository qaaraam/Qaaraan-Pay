import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { appDatabaseUrl } from "@/lib/db-url";

// One client per server process; reused across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // The address is read when the first query runs, so the app can be built without a database.
  // A missing DATABASE_URL then fails on that first query with a clear connection error.
  // A few connections per instance, dropped soon after use: a sleeping serverless instance must
  // not wake up holding a connection the database has already closed.
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: appDatabaseUrl(process.env.DATABASE_URL ?? ""),
      max: 5,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
    }),
  });
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
