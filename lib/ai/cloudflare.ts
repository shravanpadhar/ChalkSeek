import "server-only";
import { env } from "../env";
import { postJson, ProviderError } from "./http";

export const EMBED_MODEL = "@cf/baai/bge-m3";
export const RERANK_MODEL = "@cf/baai/bge-reranker-base";
const TIMEOUT_MS = 8000;
const DIM = 1024;

function run(model: string, body: unknown, signal?: AbortSignal) {
  if (!env.cloudflareAccount || !env.cloudflareToken) throw new ProviderError("cloudflare", "no_key");
  return postJson(
    "cloudflare",
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.cloudflareAccount)}/ai/run/${model}`,
    { authorization: `Bearer ${env.cloudflareToken}` }, body, TIMEOUT_MS, signal,
  );
}

export async function embed(texts: string[], signal?: AbortSignal): Promise<number[][]> {
  const json = (await run(EMBED_MODEL, { text: texts }, signal)) as { result?: { data?: unknown } } | null;
  const data = json?.result?.data;
  const valid = Array.isArray(data) && data.length === texts.length
    && data.every((v) => Array.isArray(v) && v.length === DIM && v.every(Number.isFinite));
  if (!valid) throw new ProviderError("cloudflare", "shape");
  return data as number[][];
}

/** Returns one score per text, in the order the texts were given. */
export async function rerank(query: string, texts: string[], signal?: AbortSignal): Promise<number[]> {
  const json = (await run(
    RERANK_MODEL, { query, top_k: texts.length, contexts: texts.map((text) => ({ text })) }, signal,
  )) as { result?: { response?: unknown } } | null;
  const rows = json?.result?.response;
  if (!Array.isArray(rows)) throw new ProviderError("cloudflare", "shape");
  const scores = new Array<number>(texts.length).fill(NaN);
  for (const row of rows as { id?: unknown; score?: unknown }[]) {
    if (Number.isInteger(row?.id) && typeof row.score === "number") scores[row.id as number] = row.score;
  }
  if (scores.length !== texts.length || !scores.every(Number.isFinite)) throw new ProviderError("cloudflare", "shape");
  return scores;
}
