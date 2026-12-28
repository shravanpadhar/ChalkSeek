/** One small call to each provider. Prints model, status, time and output shape. Never prints a key. */
import { embed, EMBED_MODEL, rerank, RERANK_MODEL } from "../lib/ai/cloudflare";
import { gemini } from "../lib/ai/gemini";
import { groq } from "../lib/ai/groq";
import { ProviderError } from "../lib/ai/http";
import type { Prompt } from "../lib/ai/prompts";
import { query } from "../lib/db";
import { env } from "../lib/env";

const prompt: Prompt = {
  system: "Reply with JSON only.",
  user: 'Return {"ok": true}.',
  schema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
};
const shape = (text: string) => `JSON with keys: ${Object.keys(JSON.parse(text)).join(", ")}`;

const checks: [string, () => Promise<string>][] = [
  [EMBED_MODEL, async () => {
    const v = await embed(["alpha-beta pruning", "boosting"]);
    return `${v.length} vectors of ${v[0].length}`;
  }],
  [RERANK_MODEL, async () => {
    const s = await rerank("What is boosting?", ["Pasta needs salted water.", "Boosting combines weak classifiers."]);
    return `${s.length} scores, relevant text ${s[1] > s[0] ? "wins" : "DOES NOT WIN"}`;
  }],
  [env.geminiModel, async () => shape(await gemini(env.geminiModel, prompt, 12_000))],
  [env.geminiFallbackModel, async () => shape(await gemini(env.geminiFallbackModel, prompt, 12_000))],
  [env.groqModel, async () => shape(await groq(env.groqModel, prompt, 12_000))],
  ["Neon", async () => {
    if (!env.databaseUrl) throw new ProviderError("neon", "no_key");
    const rows = await query("select count(*)::int as n from usage_counter", []);
    if (!rows) throw new Error("no answer, or sql/001_init.sql has not been run");
    return "tables found";
  }],
];

const results = await Promise.all(checks.map(async ([model, run]) => {
  const from = performance.now();
  try {
    return { model, status: "ok", ms: Math.round(performance.now() - from), output: await run(), from };
  } catch (error) {
    const reason = error instanceof ProviderError ? error.message : error instanceof SyntaxError ? "not JSON" : (error as Error).message;
    return { model, status: "FAILED", ms: 0, output: reason, from };
  }
}).map(async (p) => {
  const { from, ...rest } = await p;
  return { ...rest, ms: Math.round(performance.now() - from) };
}));
console.table(results);
if (results.some((r) => r.status !== "ok")) process.exitCode = 1;
