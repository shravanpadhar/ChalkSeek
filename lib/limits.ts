import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { query } from "./db";
import { env } from "./env";

export const PER_HOUR = 10;
export const PER_DAY = 30;
/** Used when the database is down, because each server instance then counts alone. */
export const PER_HOUR_WITHOUT_DB = 3;

export type LimitResult = { ok: true } | { ok: false; message: string; retryAfter: number };

const COUNT = `insert into usage_counter (scope, window_key, used, expires_at)
values ($1, $2, 1, $3)
on conflict (scope, window_key)
do update set used = usage_counter.used + 1
where usage_counter.used < $4
returning used`;

const memory = new Map<string, { used: number; expires: number }>();
const instanceSalt = randomBytes(32).toString("hex");

function countInMemory(scope: string, key: string, limit: number, expires: number): boolean {
  const now = Date.now();
  if (memory.size > 5000) for (const [k, v] of memory) if (v.expires < now) memory.delete(k);
  const id = `${scope}|${key}`;
  const entry = memory.get(id) ?? { used: 0, expires };
  if (entry.used >= limit) return false;
  entry.used++;
  memory.set(id, entry);
  return true;
}

/** true = counted, false = limit reached, null = database unavailable. */
async function countInDatabase(scope: string, key: string, limit: number, expires: number) {
  const rows = await query(COUNT, [scope, key, new Date(expires).toISOString(), limit]);
  return rows && rows.length > 0;
}

function windows(now: number) {
  const iso = new Date(now).toISOString();
  const hour = 3_600_000, day = 86_400_000;
  return {
    hour: { key: iso.slice(0, 13), end: (Math.floor(now / hour) + 1) * hour },
    day: { key: iso.slice(0, 10), end: (Math.floor(now / day) + 1) * day },
  };
}

/** A hash that changes every day. The IP address itself is never stored. */
export function visitorId(headers: Headers, now = Date.now()): string {
  const ip = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const date = new Date(now).toISOString().slice(0, 10);
  return createHmac("sha256", env.rateSalt ?? instanceSalt).update(`${ip}|${date}`).digest("hex");
}

function wait(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  if (minutes >= 90) return `${Math.round(minutes / 60)} hours`;
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

export async function countVisitor(visitor: string, now = Date.now()): Promise<LimitResult> {
  if (Math.random() < 1 / 50) await sweep();
  const { hour, day } = windows(now);
  const refuse = (count: number, period: string, end: number): LimitResult => {
    const retryAfter = Math.max(1, Math.ceil((end - now) / 1000));
    return {
      ok: false, retryAfter,
      message: `You've asked ${count} questions ${period}. Try again in ${wait(retryAfter)}, or open a saved example.`,
    };
  };

  const inHour = await countInDatabase(visitor, hour.key, PER_HOUR, hour.end);
  if (inHour === false) return refuse(PER_HOUR, "this hour", hour.end);
  if (inHour) {
    const inDay = await countInDatabase(visitor, day.key, PER_DAY, day.end);
    if (inDay === false) return refuse(PER_DAY, "today", day.end);
    if (inDay) return { ok: true };
  }
  return countInMemory(visitor, hour.key, PER_HOUR_WITHOUT_DB, hour.end)
    ? { ok: true } : refuse(PER_HOUR_WITHOUT_DB, "this hour", hour.end);
}

/** Takes one written answer from the whole site's daily allowance. */
export async function takeAnswer(now = Date.now()): Promise<boolean> {
  const cap = env.dailyAnswerCap;
  if (cap <= 0) return false;
  const { day } = windows(now);
  return (await countInDatabase("global", day.key, cap, day.end)) ?? countInMemory("global", day.key, cap, day.end);
}

export async function countFeedback(visitor: string, now = Date.now()): Promise<boolean> {
  const { day } = windows(now);
  return (await countInDatabase(`feedback:${visitor}`, day.key, PER_DAY, day.end)) ?? false;
}

async function sweep() {
  await query("delete from usage_counter where expires_at < now()", []);
  await query("delete from answer_cache where expires_at < now()", []);
}

export function resetMemoryLimits() {
  memory.clear();
}
