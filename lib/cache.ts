import "server-only";
import { createHash } from "node:crypto";
import { PROMPT_VERSION } from "./ai/prompts";
import { query } from "./db";
import type { AnswerEvent, Language, Mode, MomentsEvent } from "./types";

export type CachedAnswer = { moments: MomentsEvent; answer: AnswerEvent };

export const normalise = (question: string) =>
  question.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim().replace(/[\s?.!।]+$/u, "");

export function cacheKey(input: {
  question: string; lecture: string | null; language: Language; mode: Mode; indexVersion: string;
}): string {
  const parts = [normalise(input.question), input.lecture, input.language, input.mode, input.indexVersion, PROMPT_VERSION];
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export async function readCache(key: string): Promise<CachedAnswer | null> {
  const rows = await query("select payload from answer_cache where cache_key = $1 and expires_at > now()", [key]);
  return (rows?.[0]?.payload as CachedAnswer | undefined) ?? null;
}

/** `searchedAs` is the visitor's question in English, so it is left out. Question text is never stored. */
export async function writeCache(key: string, { moments, answer }: CachedAnswer): Promise<void> {
  const payload: CachedAnswer = { moments: { ...moments, searchedAs: undefined }, answer };
  await query(
    `insert into answer_cache (cache_key, payload, expires_at) values ($1, $2::jsonb, now() + interval '30 days')
     on conflict (cache_key) do update set payload = excluded.payload, created_at = now(), expires_at = excluded.expires_at`,
    [key, JSON.stringify(payload)],
  );
}
