import { beforeEach, describe, expect, it, vi } from "vitest";

/** A tiny stand-in for the Postgres tables, which follows the same counting rule as the SQL. */
const db = vi.hoisted(() => ({ counters: new Map<string, number>(), cache: new Map<string, string>(), params: [] as unknown[] }));
vi.mock("@/lib/db", () => ({
  query: async (sql: string, params: unknown[]) => {
    db.params.push(...params);
    if (sql.startsWith("insert into usage_counter")) {
      const [scope, window, , limit] = params as [string, string, string, number];
      const used = db.counters.get(`${scope}|${window}`) ?? 0;
      if (used > 0 && used >= limit) return [];
      db.counters.set(`${scope}|${window}`, used + 1);
      return [{ used: used + 1 }];
    }
    if (sql.startsWith("insert into answer_cache")) db.cache.set(params[0] as string, params[1] as string);
    if (sql.startsWith("select payload")) {
      const hit = db.cache.get(params[0] as string);
      return hit ? [{ payload: JSON.parse(hit) }] : [];
    }
    return [];
  },
}));

import { cacheKey, normalise, readCache, writeCache } from "@/lib/cache";
import { countVisitor, takeAnswer, visitorId } from "@/lib/limits";

const NOW = Date.UTC(2026, 11, 28, 17, 36);
beforeEach(() => { db.counters.clear(); db.cache.clear(); db.params.length = 0; });

describe("limits with a database", () => {
  it("refuses the 11th question in an hour and says when to come back", async () => {
    for (let i = 0; i < 10; i++) expect((await countVisitor("v", NOW)).ok).toBe(true);
    expect(await countVisitor("v", NOW)).toEqual({
      ok: false, retryAfter: 1440, message: "You've asked 10 questions this hour. Try again in 24 minutes, or open a saved example.",
    });
    expect((await countVisitor("someone else", NOW)).ok).toBe(true);
    expect((await countVisitor("v", NOW + 1440_000)).ok).toBe(true);
  });
  it("refuses the 31st question in a day", async () => {
    const day = Date.UTC(2026, 11, 28);
    for (let i = 0; i < 30; i++) expect((await countVisitor("v", day + Math.floor(i / 10) * 3_600_000)).ok).toBe(true);
    expect(await countVisitor("v", day + 4 * 3_600_000)).toMatchObject({ ok: false, retryAfter: 72_000, message: expect.stringContaining("30 questions today. Try again in 20 hours") });
  });
  it("allows no answers when the cap is 0", async () => {
    vi.stubEnv("DAILY_ANSWER_CAP", "0");
    expect(await takeAnswer(NOW)).toBe(false);
    vi.unstubAllEnvs();
  });
  it("hides the IP address and changes the ID every day", () => {
    vi.stubEnv("RATE_SALT", "salt");
    const headers = new Headers({ "x-real-ip": "203.0.113.7" });
    const id = visitorId(headers, NOW);
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(visitorId(headers, NOW)).toBe(id);
    expect(visitorId(headers, NOW + 86_400_000)).not.toBe(id);
    vi.unstubAllEnvs();
  });
});

describe("cache", () => {
  const input = { question: "What is boosting?", lecture: null, language: "en", mode: "full", indexVersion: "v1" } as const;
  it("treats small spelling differences as the same question", () => {
    expect(normalise("  What  is BOOSTING ?? ")).toBe("what is boosting");
    expect(cacheKey({ ...input, question: "what is  boosting" })).toBe(cacheKey(input));
  });
  it("changes with every other setting", () => {
    const keys = [input, { ...input, lecture: "17" }, { ...input, language: "hi" as const }, { ...input, mode: "dense" as const }, { ...input, indexVersion: "v2" }].map(cacheKey);
    expect(new Set(keys).size).toBe(5);
  });
  it("returns what was stored, without any question text", async () => {
    const moments = { moments: [], candidates: [], notices: [], timings: { translateMs: 0, embedMs: 0, searchMs: 0, rerankMs: 0 }, searchedAs: "private words" };
    const answer = { status: "answered" as const, sentences: [], model: "m", cached: false, removed: 0, key: "k" };
    await writeCache("k", { moments, answer });
    expect((await readCache("k"))?.answer).toEqual(answer);
    expect(JSON.stringify(db.params)).not.toContain("private words");
    expect(await readCache("other")).toBeNull();
  });
});
