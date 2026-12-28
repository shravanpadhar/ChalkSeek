import { env, usingTestData } from "@/lib/env";
import { findIndex } from "@/lib/index-store";

export const dynamic = "force-dynamic";

/** Reports which keys exist, never their values. Calls no provider. */
export function GET(): Response {
  let index: { loaded: boolean; version?: string; lectures?: number; chunks?: number; error?: string };
  try {
    const store = findIndex();
    index = store
      ? { loaded: true, version: store.meta.version, lectures: store.lectures.length, chunks: store.chunks.length }
      : { loaded: false, error: "not built yet" };
  } catch {
    index = { loaded: false, error: "damaged" };
  }
  return Response.json(
    {
      ok: index.loaded,
      index,
      testData: usingTestData(),
      keys: {
        cloudflare: Boolean(env.cloudflareAccount && env.cloudflareToken),
        gemini: Boolean(env.geminiKey),
        groq: Boolean(env.groqKey),
        database: Boolean(env.databaseUrl),
        rateSalt: Boolean(env.rateSalt),
      },
      thresholdSet: env.rerankMinScore !== null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
