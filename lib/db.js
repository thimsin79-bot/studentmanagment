// Database connection (server only). Import this from server code (route handlers, server actions),
// never from the browser code in lib/schoolApp.js.
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const globalForPrisma = globalThis;

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  const adapter = new PrismaPg({ connectionString: url });
  return new PrismaClient({ adapter });
}

// Reuse one client during development, so hot reloads do not open new connections
export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
