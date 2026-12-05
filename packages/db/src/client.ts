import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema.js";
import type { Db } from "./repository.js";

/** Where the SQL migrations live. Overridable for the bundled production build. */
export const defaultMigrationsDir = () =>
  process.env.MIGRATIONS_DIR ?? fileURLToPath(new URL("../migrations", import.meta.url));

/**
 * Options for every connection, chosen for Supabase's transaction pooler (port 6543):
 * - prepare: false: the pooler can't keep prepared statements between transactions.
 * - max_pipeline: 1: send a query only after the previous one on that connection has
 *   finished. The pooler hands the database connection to someone else as soon as a
 *   query ends, and silently drops anything sent before that, so pipelined queries
 *   never get an answer and the request hangs (postgres v4 pipelines by default; v3
 *   did it on reused connections). Parallel queries still run, one per connection.
 */
export const CONNECTION_OPTIONS = { prepare: false, max_pipeline: 1 } as const;

export function createDb(databaseUrl: string, maxConnections = 5): { db: Db; close: () => Promise<void> } {
  const sql = postgres(databaseUrl, { ...CONNECTION_OPTIONS, max: maxConnections });
  return { db: drizzle(sql, { schema }) as unknown as Db, close: () => sql.end() };
}

export async function runMigrations(databaseUrl: string, migrationsFolder = defaultMigrationsDir()) {
  const sql = postgres(databaseUrl, { ...CONNECTION_OPTIONS, max: 1 });
  try {
    await migrate(drizzle(sql), { migrationsFolder });
  } finally {
    await sql.end();
  }
}
