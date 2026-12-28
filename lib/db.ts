import "server-only";
import { neon } from "@neondatabase/serverless";
import { env } from "./env";

const TIMEOUT_MS = 3000;
/** After a failure, skip the database for a while so visitors do not wait for it on every step. */
const PAUSE_MS = 60_000;

let pausedUntil = 0;

export type Row = Record<string, unknown>;

/** Returns null when there is no database or it does not answer. Callers must have a fallback. */
export async function query(sql: string, params: unknown[]): Promise<Row[] | null> {
  if (!env.databaseUrl || Date.now() < pausedUntil) return null;
  try {
    const run = neon(env.databaseUrl);
    return (await run.query(sql, params, {
      fetchOptions: { signal: AbortSignal.timeout(TIMEOUT_MS) },
    })) as Row[];
  } catch {
    pausedUntil = Date.now() + PAUSE_MS;
    console.warn("database_failed");
    return null;
  }
}

export function resetDatabasePause() {
  pausedUntil = 0;
}
