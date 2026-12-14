import path from "node:path";
import fs from "node:fs";

import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

import { PrismaClient } from "../generated/prisma/client";

const DEFAULT_DATABASE_URL = "file:./prisma/dev.db";

/**
 * The standalone build (`.next/standalone/server.js`) calls `process.chdir(__dirname)`,
 * so a relative `file:` URL would resolve from `.next/standalone` instead of the
 * project root. We always resolve relative paths against the project root (the
 * directory containing `next.config.ts` / `next.config.js`) so dev, build and
 * standalone all hit the same database.
 */
function projectRoot(): string {
  const fromEnv = process.env.__NEXT_PRIVATE_OUTPUT_FILE_TRACING_ROOT;
  if (fromEnv) return fromEnv;

  // Standalone layout: cwd contains server.js + its own package.json + .next subdir.
  // In that case the real project root is one level up.
  let dir = process.cwd();
  if (
    fs.existsSync(path.join(dir, "server.js")) &&
    fs.existsSync(path.join(dir, "package.json")) &&
    fs.existsSync(path.join(dir, ".next"))
  ) {
    dir = path.dirname(dir);
  }

  // Walk up from cwd until we find next.config (the true project root).
  for (let i = 0; i < 6; i++) {
    if (
      fs.existsSync(path.join(dir, "next.config.ts")) ||
      fs.existsSync(path.join(dir, "next.config.js")) ||
      fs.existsSync(path.join(dir, "next.config.mjs")) ||
      fs.existsSync(path.join(dir, "next.config.cjs"))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

/**
 * Resolves the SQLite file path to an absolute path.
 *
 * `better-sqlite3` resolves relative paths against the current working
 * directory, which differs between the Prisma CLI, `next dev` and
 * `next start`. Pinning the path to the project root keeps all three in sync.
 */
export function resolveDatabaseUrl(): string {
  const url = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  if (!url.startsWith("file:")) return url;

  const filePath = url.slice("file:".length);
  if (filePath === ":memory:" || path.isAbsolute(filePath)) return url;

  return `file:${path.join(projectRoot(), filePath)}`;
}

/**
 * Creates a Prisma Client bound to the local SQLite database.
 *
 * This module deliberately has no `server-only` marker so that it can be
 * imported from plain Node scripts (notably `prisma/seed.ts`, which runs under
 * `tsx` where the `react-server` condition is not set). Application code
 * should import the singleton from `@/lib/prisma` instead.
 */
export function createPrismaClient(): PrismaClient {
  const adapter = new PrismaBetterSqlite3({ url: resolveDatabaseUrl() });
  return new PrismaClient({ adapter });
}
